import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileEdit,
  Globe,
  History,
  Inbox,
  Layers,
  LayoutList,
  Link2,
  Loader2,
  Lock,
  Mail,
  Maximize2,
  Menu,
  Monitor,
  MoreHorizontal,
  Palette,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import {
  OnlineCVRecord,
  PortfolioData,
  PortfolioThemeId,
  TalentAvailabilityStatus,
  TalentWorkMode,
} from '../../types/wemantche';
import {
  TALENT_AVAILABILITY_OPTIONS,
  TALENT_SECTORS,
  TALENT_WORK_MODE_OPTIONS,
} from '../../utils/talentDirectory';
import {
  PORTFOLIO_TEMPLATES,
  PortfolioTemplateMeta,
  resolvePortfolioTheme,
} from '../../data/portfolioTemplates';
import {
  compressPortfolioImage,
  normalizePortfolioData,
  upsertHeroGalleryImage,
} from '../../utils/portfolioHelpers';
import {
  applyThemeSwitchToPortfolioData,
  dedupeOnlineCvsByCvId,
  mapOnlineCvsByCvId,
} from '../../utils/portfolioUnified';
import {
  formatExpiryDateFr,
  formatSubscriptionPriceLabel,
} from '../../utils/subscriptions';
import { PortfolioContentEditor, PortfolioEditorTab } from './PortfolioContentEditor';
import { PortfolioFaviconPicker } from './PortfolioFaviconPicker';
import { PortfolioNavbarEditor } from './PortfolioNavbarEditor';
import { OnlineCvAnalyticsPanel } from './OnlineCvAnalyticsPanel';
import { OnlineCvMessagesPanel } from './OnlineCvMessagesPanel';
import { OnlineCvHistoryPanel } from './OnlineCvHistoryPanel';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { ClassicA4ProjectsShowcase } from '../portfolio/sharedPortfolio';
import { CVRenderer } from '../renderers/CVRenderer';
import { ResponsivePreviewFrame } from './ResponsivePreviewFrame';

type OnlineStudioTab =
  | 'modele'
  | 'identite'
  | 'sections'
  | 'menu'
  | 'contenu'
  | 'design'
  | 'lien'
  | 'stats'
  | 'messages'
  | 'historique';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';

const STUDIO_TABS: {
  id: OnlineStudioTab;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { id: 'modele', label: 'Modèle', icon: Palette },
  { id: 'identite', label: 'Identité', icon: Sparkles },
  { id: 'sections', label: 'Sections', icon: LayoutList },
  { id: 'menu', label: 'Menu', icon: Menu },
  { id: 'contenu', label: 'Contenu', icon: Layers },
  { id: 'design', label: 'Design', icon: SlidersHorizontal },
  { id: 'lien', label: 'Lien', icon: Link2 },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'messages', label: 'Messages', icon: Inbox },
  { id: 'historique', label: 'Historique', icon: History },
];

function sanitizeSlugPreview(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function ThemeMiniPreview({ template }: { template: PortfolioTemplateMeta }) {
  if (template.id === 'agency-yellow') {
    return (
      <div className="h-12 w-20 shrink-0 rounded-md bg-[#0D0E0D] border border-white/10 overflow-hidden flex flex-col">
        <div className="bg-white rounded-b-[7px] px-1.5 pt-1 pb-1.5 space-y-0.5">
          <div className="h-1.5 w-full rounded-full bg-[#0D0E0D]" />
          <div className="flex items-center justify-center gap-0.5">
            <div className="w-1 h-1 rounded-full bg-[#F6D91A]" />
            <div className="h-1 w-7 rounded-full bg-[#0D0E0D]" />
          </div>
        </div>
        <div className="flex-1 px-1.5 flex items-center justify-between gap-1">
          <div className="h-2 flex-1 rounded bg-[#242624]" />
          <div className="h-2 w-4 rounded bg-[#F6D91A]" />
        </div>
      </div>
    );
  }
  if (template.id === 'designer-amber') {
    return (
      <div className="h-12 w-20 shrink-0 rounded-md bg-[#FBF8F1] border border-[#E7E0D3] overflow-hidden flex flex-col justify-between">
        <div className="p-1 space-y-0.5">
          <div className="h-1.5 w-full rounded-full bg-[#16120E]" />
          <div className="flex items-center justify-center gap-0.5 pt-0.5">
            <div className="h-1 w-4 rounded-full bg-[#16120E]" />
            <div className="h-1 w-5 rounded-full bg-[#F59E0B]" />
          </div>
          <div className="mx-auto w-5 h-3 rounded-t-full bg-[#DFD5C0]" />
        </div>
        <div className="h-2 bg-[#16120E] border-t-2 border-[#F59E0B]" />
      </div>
    );
  }
  if (template.id === 'dev-minimal') {
    return (
      <div className="h-12 w-20 shrink-0 rounded-md bg-[#ECEBE6] border border-[#DFDDD6] p-1 flex">
        <div className="w-full bg-[#FAF9F6] rounded-[3px] border border-[#DFDDD6] p-1 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="h-1 w-7 rounded-sm bg-[#111827]" />
              <div className="h-0.5 w-5 rounded-full bg-[#9CA3AF]" />
            </div>
            <div className="w-3 h-3 rounded-full bg-[#D6D3CB]" />
          </div>
          <div className="grid grid-cols-3 gap-0.5">
            <div className="h-2 rounded-[1px] bg-[#E5E3DD]" />
            <div className="h-2 rounded-[1px] bg-[#E5E3DD]" />
            <div className="h-2 rounded-[1px] bg-[#E5E3DD]" />
          </div>
        </div>
      </div>
    );
  }
  if (template.id === 'uiux-sunny') {
    return (
      <div className="h-12 w-20 shrink-0 rounded-md bg-white border border-[#E2E8F0] p-1.5 flex flex-col justify-between overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex -space-x-0.5">
            <div className="w-2 h-2 rounded-full bg-[#FACC15]" />
            <div className="w-2 h-2 rounded-full bg-[#1D8BF1]" />
          </div>
          <div className="h-1.5 w-5 rounded-full bg-[#FACC15]" />
        </div>
        <div className="flex items-center justify-between gap-1">
          <div className="space-y-0.5 flex-1">
            <div className="h-1 w-7 rounded-full bg-[#EAB308]" />
            <div className="h-0.5 w-8 rounded-full bg-[#CBD5E1]" />
          </div>
          <div className="w-4 h-4 rounded bg-[#1D8BF1]" />
        </div>
      </div>
    );
  }
  return (
    <div className="h-12 w-20 shrink-0 rounded-md bg-[#EFF4FA] border border-[#DCE5F0] p-1 flex items-center justify-center overflow-hidden">
      <div className="w-7 h-full bg-white border border-[#CBD5E1] shadow-2xs p-0.5 space-y-0.5">
        <div className="h-1.5 w-full rounded-[1px] bg-[#0B1F33]" />
        <div className="grid grid-cols-3 gap-0.5">
          <div className="col-span-1 h-4 bg-[#EAF2F8]" />
          <div className="col-span-2 space-y-0.5">
            <div className="h-0.5 bg-[#CBD5E1] rounded-full" />
            <div className="h-0.5 bg-[#E2E8F0] rounded-full" />
            <div className="h-0.5 bg-[#E2E8F0] rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardOnlineCVTab() {
  const {
    cvList,
    activeCv,
    selectCv,
    createNewCv,
    updateCvById,
    listOnlineCvs,
    saveOnlineCv,
    deleteOnlineCv,
    uploadPortfolioImage,
    listOnlineCvRevisions,
    rollbackOnlineCvRevision,
    getOnlineCvAnalytics,
    listOnlineCvMessages,
    updateOnlineCvMessageRead,
    deleteOnlineCvMessage,
    hasActiveOnlineCvSubscription,
    subscriptionEntitlements,
    subscriptionPlans,
    setDashboardTab,
    setRoute,
    user,
    notify,
  } = useWemantche();

  const [onlineCvs, setOnlineCvs] = useState<OnlineCVRecord[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const [studioTab, setStudioTab] = useState<OnlineStudioTab>('modele');
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [actionsOpen, setActionsOpen] = useState(false);

  const [selectedCvId, setSelectedCvId] = useState<string>(activeCv?.id || cvList[0]?.id || '');
  const [selectedTheme, setSelectedTheme] = useState<PortfolioThemeId>(() =>
    resolvePortfolioTheme(activeCv || cvList[0])
  );
  const [slugInput, setSlugInput] = useState<string>('');
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [showContact, setShowContact] = useState<boolean>(true);
  const [allowPdfDownload, setAllowPdfDownload] = useState<boolean>(true);
  const [isOpenToWork, setIsOpenToWork] = useState<boolean>(false);
  const [availabilityStatus, setAvailabilityStatus] =
    useState<TalentAvailabilityStatus>('immediate');
  const [preferredWorkModes, setPreferredWorkModes] = useState<TalentWorkMode[]>([]);
  const [experienceYearsInput, setExperienceYearsInput] = useState<string>('');
  const [targetSector, setTargetSector] = useState<string>('');
  const [salaryExpectation, setSalaryExpectation] = useState<string>('');

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [editorExternalTab, setEditorExternalTab] = useState<PortfolioEditorTab | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [historyPast, setHistoryPast] = useState<PortfolioData[]>([]);
  const [historyFuture, setHistoryFuture] = useState<PortfolioData[]>([]);
  const [heroUploading, setHeroUploading] = useState(false);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const listOnlineCvsRef = useRef(listOnlineCvs);
  listOnlineCvsRef.current = listOnlineCvs;
  const listRevisionsRef = useRef(listOnlineCvRevisions);
  listRevisionsRef.current = listOnlineCvRevisions;
  const getAnalyticsRef = useRef(getOnlineCvAnalytics);
  getAnalyticsRef.current = getOnlineCvAnalytics;
  const listMessagesRef = useRef(listOnlineCvMessages);
  listMessagesRef.current = listOnlineCvMessages;

  const stableFetchRevisions = useCallback(
    (id: string) => listRevisionsRef.current(id),
    []
  );
  const stableFetchAnalytics = useCallback(
    (id: string, days: number) => getAnalyticsRef.current(id, days),
    []
  );
  const stableFetchMessages = useCallback(
    (id: string, unreadOnly?: boolean) => listMessagesRef.current(id, unreadOnly),
    []
  );

  // Enforce strict 1 CV = 1 Online CV mapping
  const uniqueOnlineCvs = useMemo(() => dedupeOnlineCvsByCvId(onlineCvs), [onlineCvs]);
  const onlineByCvId = useMemo(() => mapOnlineCvsByCvId(uniqueOnlineCvs), [uniqueOnlineCvs]);

  const selectedCv = useMemo(
    () => cvList.find((c) => c.id === selectedCvId) || cvList[0] || null,
    [cvList, selectedCvId]
  );

  const existingForSelected = useMemo(
    () => (selectedCv ? onlineByCvId.get(selectedCv.id) || null : null),
    [onlineByCvId, selectedCv]
  );

  const fetchList = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const items = await listOnlineCvsRef.current();
      setOnlineCvs(dedupeOnlineCvsByCvId(items));
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Impossible de charger vos CV en ligne.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    let active = true;
    const id = existingForSelected?.id;
    if (!id) {
      setUnreadMessagesCount(0);
      return;
    }
    void stableFetchMessages(id, true)
      .then((res) => {
        if (active) setUnreadMessagesCount(res.unreadCount);
      })
      .catch(() => {
        if (active) setUnreadMessagesCount(0);
      });
    return () => {
      active = false;
    };
  }, [existingForSelected?.id, stableFetchMessages]);

  useEffect(() => {
    if (!selectedCv) return;
    const match = onlineByCvId.get(selectedCv.id);
    if (match) {
      setSlugInput(match.slug);
      setIsPublic(match.isPublic);
      setShowContact(match.showContact);
      setAllowPdfDownload(match.allowPdfDownload);
      setIsOpenToWork(Boolean(match.isOpenToWork));
      setAvailabilityStatus(match.availabilityStatus || 'immediate');
      setPreferredWorkModes(match.preferredWorkModes || []);
      setExperienceYearsInput(
        match.experienceYears !== null && match.experienceYears !== undefined
          ? String(match.experienceYears)
          : ''
      );
      setTargetSector(match.targetSector || '');
      setSalaryExpectation(match.salaryExpectation || '');
    } else if (!slugInput) {
      const base = selectedCv.personal.fullName || selectedCv.docTitle || 'mon-cv';
      setSlugInput(sanitizeSlugPreview(base));
      setIsPublic(true);
      setShowContact(true);
      setAllowPdfDownload(true);
      setIsOpenToWork(false);
      setAvailabilityStatus('immediate');
      setPreferredWorkModes([]);
      setExperienceYearsInput('');
      setTargetSector('');
      setSalaryExpectation('');
    }
    setSelectedTheme(resolvePortfolioTheme(selectedCv));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCvId, uniqueOnlineCvs.length]);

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

  const cleanSlug = sanitizeSlugPreview(slugInput);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const livePath = cleanSlug ? `/?cv=${encodeURIComponent(cleanSlug)}` : '/?cv=mon-cv';
  const liveUrl = `${origin}${livePath}`;

  const handleSelectCv = (id: string) => {
    setSelectedCvId(id);
    selectCv(id);
    const doc = cvList.find((c) => c.id === id);
    const match = onlineByCvId.get(id);
    if (match) {
      setSlugInput(match.slug);
      setIsPublic(match.isPublic);
      setShowContact(match.showContact);
      setAllowPdfDownload(match.allowPdfDownload);
      setIsOpenToWork(Boolean(match.isOpenToWork));
      setAvailabilityStatus(match.availabilityStatus || 'immediate');
      setPreferredWorkModes(match.preferredWorkModes || []);
      setExperienceYearsInput(
        match.experienceYears !== null && match.experienceYears !== undefined
          ? String(match.experienceYears)
          : ''
      );
      setTargetSector(match.targetSector || '');
      setSalaryExpectation(match.salaryExpectation || '');
    } else {
      const base = doc?.personal.fullName || doc?.docTitle || 'mon-cv';
      setSlugInput(sanitizeSlugPreview(base));
      setIsPublic(true);
      setShowContact(true);
      setAllowPdfDownload(true);
      setIsOpenToWork(false);
      setAvailabilityStatus('immediate');
      setPreferredWorkModes([]);
      setExperienceYearsInput('');
      setTargetSector('');
      setSalaryExpectation('');
    }
    setSelectedTheme(resolvePortfolioTheme(doc));
  };

  const handleChooseTheme = (themeId: PortfolioThemeId) => {
    setSelectedTheme(themeId);
    if (selectedCv) {
      if (portfolioData) {
        setHistoryPast((prev) => [...prev.slice(-24), portfolioData]);
        setHistoryFuture([]);
      }
      updateCvById(selectedCv.id, (prev) => ({
        ...prev,
        portfolioTheme: themeId,
        portfolioData: prev.portfolioData
          ? applyThemeSwitchToPortfolioData(prev.portfolioData, themeId)
          : undefined,
      }));
    }
  };

  const portfolioData = useMemo(
    () => (selectedCv ? normalizePortfolioData(selectedCv, selectedTheme) : null),
    [selectedCv, selectedTheme]
  );

  const handlePortfolioDataChange = useCallback(
    (next: PortfolioData) => {
      if (!selectedCv) return;
      if (portfolioData) {
        setHistoryPast((prev) => [...prev.slice(-24), portfolioData]);
        setHistoryFuture([]);
      }
      const nextTheme = next.themeId || selectedTheme;
      updateCvById(selectedCv.id, (prev) => ({
        ...prev,
        portfolioTheme: nextTheme,
        portfolioData: { ...next, themeId: nextTheme },
      }));
    },
    [selectedCv, portfolioData, selectedTheme, updateCvById]
  );

  const handleUndo = useCallback(() => {
    if (!selectedCv || historyPast.length === 0 || !portfolioData) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [portfolioData, ...prev.slice(0, 24)]);
    setSelectedTheme(resolvePortfolioTheme(previous.themeId || selectedTheme));
    updateCvById(selectedCv.id, (prev) => ({
      ...prev,
      portfolioTheme: resolvePortfolioTheme(previous.themeId || selectedTheme),
      portfolioData: previous,
    }));
  }, [selectedCv, historyPast, portfolioData, selectedTheme, updateCvById]);

  const handleRedo = useCallback(() => {
    if (!selectedCv || historyFuture.length === 0 || !portfolioData) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-24), portfolioData]);
    setSelectedTheme(resolvePortfolioTheme(next.themeId || selectedTheme));
    updateCvById(selectedCv.id, (prev) => ({
      ...prev,
      portfolioTheme: resolvePortfolioTheme(next.themeId || selectedTheme),
      portfolioData: next,
    }));
  }, [selectedCv, historyFuture, portfolioData, selectedTheme, updateCvById]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (historyPast.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        if (historyFuture.length > 0) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyPast.length, historyFuture.length, handleUndo, handleRedo]);

  const openEditorTab = useCallback((next: OnlineStudioTab, innerTab?: PortfolioEditorTab) => {
    setStudioTab(next);
    setMobileView('editor');
    if (innerTab) {
      setEditorExternalTab(innerTab);
    }
  }, []);

  const handleSelectStudioTab = (next: OnlineStudioTab) => {
    if (next === 'identite') return openEditorTab('identite', 'presentation');
    if (next === 'sections') return openEditorTab('sections', 'sections');
    if (next === 'contenu') return openEditorTab('contenu', 'projects');
    if (next === 'design') return openEditorTab('design', 'theme');
    openEditorTab(next);
  };

  const handleJumpToSection = useCallback((sectionId: string) => {
    setSelectedSectionId(sectionId);
    openEditorTab('sections', 'sections');
  }, [openEditorTab]);

  const handleQuickHeroUpload = useCallback(
    async (file: File) => {
      if (!selectedCv || !portfolioData) return;
      setHeroUploading(true);
      try {
        const compressed = await compressPortfolioImage(file);
        const uploaded = await uploadPortfolioImage(compressed);
        const result = upsertHeroGalleryImage(portfolioData.galleryImages, uploaded, file.name);
        if (!result.ok) {
          notify(result.error, 'error');
          return;
        }
        handlePortfolioDataChange({
          ...portfolioData,
          galleryImages: result.next,
        });
        notify('Photo du héro mise à jour.', 'success');
      } catch (err: unknown) {
        notify(
          err instanceof Error ? err.message : 'Erreur lors de l’import de la photo.',
          'error'
        );
      } finally {
        setHeroUploading(false);
      }
    },
    [selectedCv, portfolioData, uploadPortfolioImage, handlePortfolioDataChange, notify]
  );

  const handlePublish = async () => {
    if (!selectedCv) {
      notify('Créez d’abord un CV dans le Studio avant de le publier.', 'error');
      return;
    }
    if (cleanSlug.length < 3) {
      setStudioTab('lien');
      setMobileView('editor');
      notify('Le lien personnalisé doit contenir au moins 3 caractères.', 'error');
      return;
    }
    if (isPublic && !hasActiveOnlineCvSubscription) {
      notify(
        'Un abonnement mensuel CV en ligne actif est requis pour publier votre portfolio public.',
        'error'
      );
      setDashboardTab('credits');
      return;
    }
    setSaving(true);
    try {
      const snapshotWithPortfolio = {
        ...selectedCv,
        portfolioTheme: selectedTheme,
        portfolioData: portfolioData ? { ...portfolioData, themeId: selectedTheme } : undefined,
      };
      const parsedExp =
        experienceYearsInput.trim() === '' ? null : Number(experienceYearsInput.trim());
      const safeExp =
        parsedExp !== null && Number.isFinite(parsedExp) && parsedExp >= 0 && parsedExp <= 50
          ? Math.round(parsedExp)
          : null;

      const saved = await saveOnlineCv({
        cv: snapshotWithPortfolio,
        slug: cleanSlug,
        isPublic,
        showContact,
        allowPdfDownload,
        isOpenToWork: isPublic ? isOpenToWork : false,
        availabilityStatus,
        preferredWorkModes,
        experienceYears: safeExp,
        targetSector: targetSector.trim() || null,
        salaryExpectation: salaryExpectation.trim() || null,
      });
      setOnlineCvs((prev) =>
        dedupeOnlineCvsByCvId([saved, ...prev.filter((item) => item.cvId !== saved.cvId)])
      );
      setSlugInput(saved.slug);
      notify(
        saved.isPublic
          ? 'CV en ligne publié et synchronisé (1 CV = 1 lien).'
          : 'Paramètres mis à jour (CV en ligne passé en privé).',
        'success'
      );
    } catch (err: unknown) {
      notify(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la publication du CV en ligne.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (slug: string) => {
    const url = `${origin}/?cv=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      notify('Lien du CV en ligne copié.', 'success');
      window.setTimeout(() => setCopiedSlug((cur) => (cur === slug ? null : cur)), 2000);
    } catch {
      notify('Impossible de copier automatiquement le lien.', 'error');
    }
  };

  const handleDelete = async (record: OnlineCVRecord) => {
    setDeletingId(record.id);
    try {
      await deleteOnlineCv(record.id);
      setOnlineCvs((prev) => prev.filter((item) => item.id !== record.id));
      notify('CV en ligne retiré.', 'info');
      setActionsOpen(false);
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Impossible de retirer ce CV en ligne.',
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const previewDoc = useMemo(
    () =>
      selectedCv
        ? {
            ...selectedCv,
            portfolioTheme: selectedTheme,
            portfolioData: portfolioData || undefined,
            personal: showContact
              ? selectedCv.personal
              : { ...selectedCv.personal, email: '', phone: '' },
          }
        : null,
    [selectedCv, selectedTheme, portfolioData, showContact]
  );

  const isPortfolioEditorTab =
    studioTab === 'identite' ||
    studioTab === 'sections' ||
    studioTab === 'contenu' ||
    studioTab === 'design';

  const statusLabel = existingForSelected
    ? existingForSelected.isPublic
      ? 'Public'
      : 'Privé'
    : 'Non publié';

  const previewFrameClass =
    previewViewport === 'mobile'
      ? 'w-[390px] max-w-full'
      : previewViewport === 'tablet'
        ? 'w-[768px] max-w-full'
        : 'w-full max-w-[1160px]';

  return (
    <div className="h-[calc(100vh-56px)] flex flex-col overflow-hidden bg-[#F4F8FC]">
      {/* Mobile View Switcher (mirrors CV Studio) */}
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
          <span>Aperçu en ligne</span>
        </button>
      </div>

      {/* EDGE-TO-EDGE SPLIT WORKBENCH (mirrors CV Studio) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[372px_1fr] xl:grid-cols-[396px_1fr] overflow-hidden">
        {/* ──── LEFT PANEL : EDITOR ──── */}
        <aside
          aria-label="Panneau d'édition du CV en ligne"
          className={`no-print flex flex-col bg-white border-r border-[#DCE7F0] min-h-0 overflow-hidden ${
            mobileView === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* 1. Panel Topbar (CV en ligne + Publier / Mettre à jour) */}
          <div className="shrink-0 px-3.5 py-2.5 bg-[#F4F8FC] border-b border-[#DCE7F0] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-bold text-[#0B1F33] whitespace-nowrap">
              <Globe size={14} className="text-[#0057B8]" />
              <span>CV en ligne</span>
            </span>

            <button
              type="button"
              onClick={() => void handlePublish()}
              disabled={saving || !selectedCv || cleanSlug.length < 3}
              className={`h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-xs ${FOCUS_RING}`}
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Globe size={13} />}
              <span>{existingForSelected ? 'Mettre à jour' : 'Publier'}</span>
            </button>
          </div>

          {/* 1b. Subscription status banner (CV en ligne mensuel) */}
          {(() => {
            const onlinePlan = subscriptionPlans.find((p) => p.planKey === 'online_cv_monthly');
            if (user?.role === 'administrateur') return null;
            if (hasActiveOnlineCvSubscription && subscriptionEntitlements.onlineCvExpiresAt) {
              return (
                <div className="shrink-0 px-3.5 py-2 bg-[#F4F8FF] border-b border-[#E1EAF8] flex items-center justify-between gap-2 text-[11px] text-[#050A38]">
                  <span className="truncate">
                    CV en ligne actif jusqu&apos;au{' '}
                    <span className="font-semibold text-[#0B56A4]">
                      {formatExpiryDateFr(subscriptionEntitlements.onlineCvExpiresAt)}
                    </span>
                  </span>
                </div>
              );
            }
            if (!hasActiveOnlineCvSubscription) {
              return (
                <div className="shrink-0 px-3.5 py-2.5 bg-[#E7F0FF] border-b border-[#0B56A4]/20 flex items-center justify-between gap-2">
                  <div className="text-[11px] leading-snug text-[#050A38] min-w-0">
                    <div className="font-semibold">Abonnement CV en ligne requis</div>
                    <div className="text-[#0B56A4] font-mono tabular-nums">
                      {formatSubscriptionPriceLabel(
                        onlinePlan?.priceXof ?? 1500,
                        onlinePlan?.durationDays ?? 30
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDashboardTab('credits')}
                    className={`h-7 px-2.5 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    Activer
                  </button>
                </div>
              );
            }
            return null;
          })()}

          {/* 2. Slim 1 CV = 1 CV en ligne Document Strip */}
          <div className="shrink-0 px-3 py-2 bg-white border-b border-[#E6EEF5] flex items-center gap-1.5">
            <select
              aria-label="Sélectionner un CV (1 CV = 1 CV en ligne)"
              value={selectedCv?.id || ''}
              onChange={(e) => handleSelectCv(e.target.value)}
              className={`flex-1 min-w-0 h-8 px-2 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg truncate cursor-pointer ${FOCUS_RING}`}
            >
              {cvList.map((doc) => {
                const online = onlineByCvId.get(doc.id);
                const suffix = online ? (online.isPublic ? ' · Public' : ' · Privé') : ' · Non publié';
                return (
                  <option key={doc.id} value={doc.id}>
                    {(doc.docTitle || doc.personal.fullName || 'CV sans titre') + suffix}
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              onClick={() => {
                createNewCv(selectedCv?.templateId);
                notify('Nouveau CV créé. Son propre lien en ligne est disponible.', 'info');
              }}
              title="Nouveau CV"
              aria-label="Nouveau CV"
              className={`w-8 h-8 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={14} />
            </button>

            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setActionsOpen((v) => !v)}
                aria-label="Plus d'actions sur ce CV en ligne"
                aria-expanded={actionsOpen}
                className={`w-8 h-8 rounded-lg bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] text-[#5B7083] hover:text-[#0B1F33] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <MoreHorizontal size={15} />
              </button>

              {actionsOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white border border-[#DCE7F0] rounded-xl shadow-lg shadow-[#0B1F33]/10 p-1.5 z-40 space-y-0.5">
                  <button
                    type="button"
                    disabled={!existingForSelected}
                    onClick={() => {
                      if (existingForSelected) void handleCopy(existingForSelected.slug);
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] disabled:opacity-40 flex items-center gap-2 cursor-pointer"
                  >
                    <Copy size={13} className="text-[#5B7083]" />
                    <span>Copier le lien</span>
                  </button>
                  {existingForSelected && (
                    <a
                      href={`/?cv=${encodeURIComponent(existingForSelected.slug)}`}
                      onClick={() => setActionsOpen(false)}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2"
                    >
                      <ExternalLink size={13} className="text-[#0057B8]" />
                      <span>Ouvrir la page publique</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      void fetchList();
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw size={13} className="text-[#5B7083]" />
                    <span>Actualiser le statut</span>
                  </button>
                  {existingForSelected && (
                    <div className="border-t border-[#E6EEF5] pt-1 mt-1">
                      <button
                        type="button"
                        disabled={deletingId === existingForSelected.id}
                        onClick={() => void handleDelete(existingForSelected)}
                        className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 size={13} />
                        <span>Retirer de la mise en ligne</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 3. Balanced 5-Column Icon+Label Tab Grid + Full-Width Status Bar */}
          <div
            role="tablist"
            aria-label="Sections de l'éditeur CV en ligne"
            className="shrink-0 grid grid-cols-5 bg-[#F4F8FC] border-b border-[#DCE7F0]"
          >
            {STUDIO_TABS.map((t) => {
              const Icon = t.icon;
              const isActive = studioTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectStudioTab(t.id)}
                  className={`relative py-2 px-1 flex flex-col items-center justify-center gap-1 text-[10.5px] font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                    isActive
                      ? 'text-[#0057B8] border-[#0057B8] bg-[#EAF2F8]/80'
                      : 'text-[#5B7083] border-transparent hover:text-[#0B1F33] hover:bg-white/60'
                  }`}
                >
                  <span className="relative inline-flex">
                    <Icon size={14} />
                    {t.id === 'messages' && unreadMessagesCount > 0 && (
                      <span
                        aria-label={`${unreadMessagesCount} message${unreadMessagesCount > 1 ? 's' : ''} non lu${unreadMessagesCount > 1 ? 's' : ''}`}
                        className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center leading-none"
                      >
                        {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                      </span>
                    )}
                  </span>
                  <span>{t.label}</span>
                </button>
              );
            })}

            {/* Full-width 1 CV = 1 CV en ligne Live Status Bar */}
            <button
              type="button"
              onClick={() => {
                if (existingForSelected) {
                  void handleCopy(existingForSelected.slug);
                } else {
                  setStudioTab('lien');
                }
              }}
              className="col-span-5 py-2 px-3 border-t border-[#DCE7F0] bg-[#EAF2F8] hover:bg-[#DCE7F0]/80 text-[#0057B8] flex items-center justify-between gap-2 text-[11px] font-bold cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                {existingForSelected?.isPublic ? (
                  <Eye size={12} className="text-[#0057B8] shrink-0" />
                ) : existingForSelected ? (
                  <Lock size={12} className="text-[#64748B] shrink-0" />
                ) : (
                  <Globe size={12} className="shrink-0" />
                )}
                <span className="truncate">
                  1 CV = 1 CV en ligne · {statusLabel}
                  {existingForSelected ? ` · ${existingForSelected.viewsCount} vue${existingForSelected.viewsCount > 1 ? 's' : ''}` : ''}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 shrink-0 font-semibold">
                {existingForSelected && copiedSlug === existingForSelected.slug ? (
                  <>
                    <Check size={12} className="text-[#0057B8]" />
                    <span className="text-[#0057B8]">Copié</span>
                  </>
                ) : (
                  <>
                    <Copy size={12} />
                    <span>{existingForSelected ? 'Copier' : 'Configurer'}</span>
                  </>
                )}
              </span>
            </button>
          </div>

          {/* 4. Scrollable Tab Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-white">
            {/* TAB: Modèle */}
            {studioTab === 'modele' && (
              <div className="space-y-3">
                <div className="space-y-0.5">
                  <h2 className="text-xs font-bold text-[#0B1F33]">Modèle du CV en ligne</h2>
                  <p className="text-[11px] text-[#5B7083] leading-relaxed">
                    Changer de modèle modifie uniquement le design : votre contenu et l’ordre de vos sections restent identiques.
                  </p>
                </div>

                <div className="space-y-2">
                  {PORTFOLIO_TEMPLATES.map((tpl) => {
                    const active = selectedTheme === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleChooseTheme(tpl.id)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${FOCUS_RING} ${
                          active
                            ? 'border-[#0057B8] bg-[#F4F8FF] ring-2 ring-[#0057B8]/15'
                            : 'border-[#DCE7F0] bg-white hover:border-[#94B8E0] hover:bg-[#FAFCFF]'
                        }`}
                      >
                        <ThemeMiniPreview template={tpl} />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0B1F33] truncate">{tpl.name}</span>
                            {active && (
                              <span className="w-4 h-4 rounded-full bg-[#0057B8] text-white flex items-center justify-center shrink-0">
                                <Check size={10} />
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-medium text-[#0057B8] truncate">{tpl.tagline}</div>
                          <div className="text-[10.5px] text-[#64748B] truncate">{tpl.audience}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TABS: Identité / Sections / Contenu / Design */}
            {isPortfolioEditorTab && (
              selectedCv && portfolioData && (selectedTheme !== 'classic-a4' || studioTab === 'contenu') ? (
                <div className="space-y-5">
                  <PortfolioContentEditor
                    cv={selectedCv}
                    themeId={selectedTheme}
                    data={portfolioData}
                    onChange={handlePortfolioDataChange}
                    onSelectTheme={handleChooseTheme}
                    onUploadImage={uploadPortfolioImage}
                    onNotify={notify}
                    canUndo={historyPast.length > 0}
                    canRedo={historyFuture.length > 0}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    externalTab={selectedTheme === 'classic-a4' ? 'projects' : editorExternalTab}
                    selectedSectionId={selectedSectionId}
                    onSelectSectionId={setSelectedSectionId}
                    embedded
                    visibleTabs={
                      selectedTheme === 'classic-a4'
                        ? ['projects']
                        : studioTab === 'contenu'
                          ? ['projects', 'services', 'stats', 'social-proof', 'gallery']
                          : []
                    }
                    hideHeroStrip={selectedTheme === 'classic-a4' || studioTab !== 'identite'}
                  />
                  {studioTab === 'sections' && selectedTheme !== 'classic-a4' && (
                    <div className="pt-4 border-t border-[#E6EEF5]">
                      <button
                        type="button"
                        onClick={() => setStudioTab('menu')}
                        className="w-full h-9 px-3 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Menu size={13} />
                        <span>Modifier le menu flottant & les liens</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center space-y-2.5">
                  <div className="text-xs font-bold text-[#0B1F33]">Mode feuille A4 classique actif</div>
                  <p className="text-[11px] text-[#5B7083] leading-relaxed">
                    Ce modèle affiche directement votre CV A4 avec vos projets illustrés. Ouvrez l’onglet « Contenu » pour gérer vos 6 projets ou choisissez un modèle portfolio complet.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('contenu');
                        setEditorExternalTab('projects');
                      }}
                      className="h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold cursor-pointer"
                    >
                      Gérer mes projets
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudioTab('modele')}
                      className="h-8 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold cursor-pointer"
                    >
                      Changer de modèle
                    </button>
                  </div>
                </div>
              )
            )}

            {/* TAB: Menu flottant & Navigation */}
            {studioTab === 'menu' && (
              selectedCv && portfolioData && selectedTheme !== 'classic-a4' ? (
                <PortfolioNavbarEditor
                  value={portfolioData.navbar}
                  sections={portfolioData.sections || []}
                  brandFallback={selectedCv.personal.fullName || selectedCv.docTitle || 'Votre Nom'}
                  onChange={(nextNavbar) =>
                    handlePortfolioDataChange({
                      ...portfolioData,
                      navbar: nextNavbar,
                    })
                  }
                />
              ) : (
                <div className="p-5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center space-y-2.5">
                  <Menu size={22} className="mx-auto text-[#0057B8]" />
                  <div className="text-xs font-bold text-[#0B1F33]">Menu flottant réservé aux modèles portfolio</div>
                  <p className="text-[11px] text-[#5B7083] leading-relaxed">
                    Choisissez un modèle portfolio complet (Agence, Designer, Développeur ou UI/UX) pour activer et personnaliser le menu flottant.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStudioTab('modele')}
                    className="h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold cursor-pointer"
                  >
                    Choisir un modèle
                  </button>
                </div>
              )
            )}

            {/* TAB: Lien & Statut (1 CV = 1 CV en ligne) */}
            {studioTab === 'lien' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label htmlFor="online-cv-slug" className="block text-xs font-bold text-[#0B1F33]">
                    Lien unique de ce CV
                  </label>
                  <input
                    id="online-cv-slug"
                    type="text"
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value)}
                    placeholder="ex: jean-dupont"
                    maxLength={60}
                    className={`w-full h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] font-mono ${FOCUS_RING}`}
                  />
                  <div className="px-2.5 py-2 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0] text-[10.5px] font-mono text-[#0057B8] break-all flex items-center gap-1.5">
                    <Link2 size={12} className="shrink-0" />
                    <span className="truncate">{liveUrl}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="mt-0.5 accent-[#0057B8]"
                    />
                    <div className="text-xs leading-snug">
                      <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                        {isPublic ? (
                          <Globe size={12} className="text-[#0057B8]" />
                        ) : (
                          <Lock size={12} className="text-[#64748B]" />
                        )}
                        <span>Accessible publiquement</span>
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        Décochez pour passer ce lien en privé sans le supprimer.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={showContact}
                      onChange={(e) => setShowContact(e.target.checked)}
                      className="mt-0.5 accent-[#0057B8]"
                    />
                    <div className="text-xs leading-snug">
                      <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                        <Mail size={12} className="text-[#0057B8]" />
                        <span>Afficher e-mail et téléphone</span>
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={allowPdfDownload}
                      onChange={(e) => setAllowPdfDownload(e.target.checked)}
                      className="mt-0.5 accent-[#0057B8]"
                    />
                    <div className="text-xs leading-snug">
                      <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                        <Download size={12} className="text-[#0057B8]" />
                        <span>Autoriser l’export PDF A4</span>
                      </div>
                    </div>
                  </label>

                  {/* Opt-in Recruiter Talent Directory */}
                  <div className="rounded-xl border border-[#DCE7F0] bg-[#F8FAFF] p-3 space-y-3">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isOpenToWork && isPublic}
                        disabled={!isPublic}
                        onChange={(e) => setIsOpenToWork(e.target.checked)}
                        className="mt-0.5 accent-[#0B56A4]"
                      />
                      <div className="text-xs leading-snug">
                        <div className="font-semibold text-[#050A38] flex items-center gap-1.5">
                          <Users size={12} className="text-[#0B56A4]" />
                          <span>Visible dans l’annuaire Talents</span>
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          {isPublic
                            ? 'Permet aux entreprises de trouver votre profil et de vous contacter via la plateforme.'
                            : 'Activez d’abord l’accès public pour apparaître dans la recherche recruteurs.'}
                        </div>
                      </div>
                    </label>

                    {isPublic && isOpenToWork && (
                      <div className="space-y-2.5 pt-2.5 border-t border-[#E1EAF8]">
                        <div>
                          <label
                            htmlFor="talent-optin-availability"
                            className="block text-[11px] font-semibold text-[#475569] mb-1"
                          >
                            Disponibilité
                          </label>
                          <select
                            id="talent-optin-availability"
                            value={availabilityStatus}
                            onChange={(e) =>
                              setAvailabilityStatus(e.target.value as TalentAvailabilityStatus)
                            }
                            className={`w-full h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#050A38] ${FOCUS_RING}`}
                          >
                            {TALENT_AVAILABILITY_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <span className="block text-[11px] font-semibold text-[#475569] mb-1">
                            Modes de travail souhaités
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {TALENT_WORK_MODE_OPTIONS.map((opt) => {
                              const active = preferredWorkModes.includes(opt.value);
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() =>
                                    setPreferredWorkModes((prev) =>
                                      prev.includes(opt.value)
                                        ? prev.filter((m) => m !== opt.value)
                                        : [...prev, opt.value]
                                    )
                                  }
                                  className={`h-7 px-2.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${FOCUS_RING} ${
                                    active
                                      ? 'bg-[#E7F0FF] border-[#0B56A4]/40 text-[#0B56A4] font-semibold'
                                      : 'bg-white border-[#DCE7F0] text-[#475569] hover:bg-[#F4F8FF]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label
                              htmlFor="talent-optin-exp"
                              className="block text-[11px] font-semibold text-[#475569] mb-1"
                            >
                              Années d’exp.
                            </label>
                            <input
                              id="talent-optin-exp"
                              type="number"
                              min={0}
                              max={50}
                              value={experienceYearsInput}
                              onChange={(e) => setExperienceYearsInput(e.target.value)}
                              placeholder="Ex. 4"
                              className={`w-full h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#050A38] font-mono tabular-nums ${FOCUS_RING}`}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="talent-optin-salary"
                              className="block text-[11px] font-semibold text-[#475569] mb-1"
                            >
                              Prétention (opt.)
                            </label>
                            <input
                              id="talent-optin-salary"
                              type="text"
                              maxLength={80}
                              value={salaryExpectation}
                              onChange={(e) => setSalaryExpectation(e.target.value)}
                              placeholder="Ex. 500k FCFA"
                              className={`w-full h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#050A38] ${FOCUS_RING}`}
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="talent-optin-sector"
                            className="block text-[11px] font-semibold text-[#475569] mb-1"
                          >
                            Secteur d’activité
                          </label>
                          <select
                            id="talent-optin-sector"
                            value={targetSector}
                            onChange={(e) => setTargetSector(e.target.value)}
                            className={`w-full h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#050A38] ${FOCUS_RING}`}
                          >
                            <option value="">Sélectionner un secteur…</option>
                            {TALENT_SECTORS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setRoute('talents');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="text-[11px] font-semibold text-[#0B56A4] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ExternalLink size={11} />
                          <span>Ouvrir l’annuaire Talents</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {portfolioData && (
                  <PortfolioFaviconPicker
                    value={portfolioData.favicon}
                    siteTitle={
                      selectedCv?.personal?.fullName
                        ? `${selectedCv.personal.fullName} — Portfolio`
                        : selectedCv?.docTitle || 'Mon CV en ligne'
                    }
                    onChange={(nextFavicon) =>
                      handlePortfolioDataChange({
                        ...portfolioData,
                        favicon: nextFavicon,
                      })
                    }
                    onUploadImage={uploadPortfolioImage}
                    onNotify={notify}
                  />
                )}

                {existingForSelected && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy(existingForSelected.slug)}
                      className={`flex-1 h-8 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#EAF2F8] text-[#0B1F33] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                    >
                      {copiedSlug === existingForSelected.slug ? <Check size={13} className="text-[#0057B8]" /> : <Copy size={13} />}
                      <span>{copiedSlug === existingForSelected.slug ? 'Copié' : 'Copier'}</span>
                    </button>
                    <a
                      href={`/?cv=${encodeURIComponent(existingForSelected.slug)}`}
                      className={`flex-1 h-8 px-3 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${FOCUS_RING}`}
                    >
                      <ExternalLink size={13} />
                      <span>Ouvrir</span>
                    </a>
                    <button
                      type="button"
                      disabled={deletingId === existingForSelected.id}
                      onClick={() => void handleDelete(existingForSelected)}
                      aria-label="Retirer ce CV en ligne"
                      className={`h-8 w-8 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer disabled:opacity-60 ${FOCUS_RING}`}
                    >
                      {deletingId === existingForSelected.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    </button>
                  </div>
                )}

                {/* 1 CV = 1 CV en ligne Directory */}
                <div className="pt-3 border-t border-[#E6EEF5] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0B1F33]">
                      Vos CV ({cvList.length}) · {uniqueOnlineCvs.length} en ligne
                    </span>
                    <button
                      type="button"
                      onClick={() => void fetchList()}
                      disabled={loading}
                      className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw size={11} className={loading ? 'animate-spin' : ''} />
                      <span>Actualiser</span>
                    </button>
                  </div>

                  {loadError && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                      {loadError}
                    </div>
                  )}

                  <ul className="divide-y divide-[#E6EEF5] border border-[#DCE7F0] rounded-xl overflow-hidden">
                    {cvList.map((doc) => {
                      const online = onlineByCvId.get(doc.id);
                      const active = doc.id === selectedCv?.id;
                      return (
                        <li key={doc.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectCv(doc.id)}
                            className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              active ? 'bg-[#F4F8FF]' : 'bg-white hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#0B1F33] truncate">
                                {doc.docTitle || doc.personal.fullName || 'CV sans titre'}
                              </div>
                              <div className="text-[10.5px] font-mono text-[#64748B] truncate">
                                {online ? `/?cv=${online.slug}` : 'Pas encore publié'}
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 inline-flex items-center gap-1 ${
                                online?.isPublic
                                  ? 'bg-[#EAF2F8] text-[#0057B8] border border-[#BFDBFE]'
                                  : online
                                    ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                    : 'bg-[#F4F8FC] text-[#64748B] border border-[#DCE7F0]'
                              }`}
                            >
                              {online?.isPublic ? <Eye size={10} /> : online ? <EyeOff size={10} /> : null}
                              {online ? (online.isPublic ? 'Public' : 'Privé') : 'Brouillon'}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}

            {/* TAB: Statistiques détaillées */}
            {studioTab === 'stats' && (
              existingForSelected ? (
                <OnlineCvAnalyticsPanel
                  onlineCvId={existingForSelected.id}
                  fetchAnalytics={stableFetchAnalytics}
                />
              ) : (
                <div className="p-5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center space-y-2.5">
                  <BarChart3 size={22} className="mx-auto text-[#0057B8]" />
                  <div className="text-xs font-bold text-[#0B1F33]">Statistiques indisponibles</div>
                  <p className="text-[11px] text-[#5B7083] leading-relaxed">
                    Publiez d’abord ce CV en ligne pour suivre les vues par jour, les sources de trafic et les clics.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStudioTab('lien')}
                    className="h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold cursor-pointer"
                  >
                    Configurer et publier
                  </button>
                </div>
              )
            )}

            {/* TAB: Messages reçus */}
            {studioTab === 'messages' && (
              existingForSelected ? (
                <OnlineCvMessagesPanel
                  onlineCvId={existingForSelected.id}
                  fetchMessages={stableFetchMessages}
                  onToggleRead={updateOnlineCvMessageRead}
                  onDelete={deleteOnlineCvMessage}
                  onUnreadCountChange={setUnreadMessagesCount}
                  onNotify={notify}
                />
              ) : (
                <div className="p-5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center space-y-2.5">
                  <Inbox size={22} className="mx-auto text-[#0057B8]" />
                  <div className="text-xs font-bold text-[#0B1F33]">Boîte de réception inactive</div>
                  <p className="text-[11px] text-[#5B7083] leading-relaxed">
                    Publiez ce CV en ligne pour recevoir directement les messages des recruteurs dans votre tableau de bord.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStudioTab('lien')}
                    className="h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold cursor-pointer"
                  >
                    Configurer et publier
                  </button>
                </div>
              )
            )}

            {/* TAB: Historique & restauration visuelle */}
            {studioTab === 'historique' && (
              existingForSelected ? (
                <OnlineCvHistoryPanel
                  onlineCvId={existingForSelected.id}
                  fetchRevisions={stableFetchRevisions}
                  onRollback={rollbackOnlineCvRevision}
                  onRestored={(result) => {
                    setOnlineCvs((prev) =>
                      dedupeOnlineCvsByCvId([
                        result.onlineCv,
                        ...prev.filter((item) => item.cvId !== result.onlineCv.cvId),
                      ])
                    );
                    setSlugInput(result.onlineCv.slug);
                    setIsPublic(result.onlineCv.isPublic);
                    setShowContact(result.onlineCv.showContact);
                    setAllowPdfDownload(result.onlineCv.allowPdfDownload);
                    const nextTheme = resolvePortfolioTheme(result.snapshot);
                    setSelectedTheme(nextTheme);
                    if (selectedCv) {
                      updateCvById(selectedCv.id, {
                        ...result.snapshot,
                        id: selectedCv.id,
                        portfolioTheme: nextTheme,
                      });
                    }
                    setHistoryPast([]);
                    setHistoryFuture([]);
                  }}
                  onNotify={notify}
                />
              ) : (
                <div className="p-5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center space-y-2.5">
                  <History size={22} className="mx-auto text-[#0057B8]" />
                  <div className="text-xs font-bold text-[#0B1F33]">Aucun historique enregistré</div>
                  <p className="text-[11px] text-[#5B7083] leading-relaxed">
                    Publiez ce CV en ligne pour enregistrer automatiquement chaque version et pouvoir la prévisualiser ou la restaurer.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStudioTab('lien')}
                    className="h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold cursor-pointer"
                  >
                    Configurer et publier
                  </button>
                </div>
              )
            )}
          </div>
        </aside>

        {/* ──── RIGHT PANEL : FULL-HEIGHT LIVE DRAFTING DESK (mirrors CV Studio) ──── */}
        <section
          aria-label="Aperçu du CV en ligne en direct"
          className={`relative bg-[#D5E2EE] min-h-0 flex flex-col overflow-hidden ${
            mobileView === 'editor' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Floating Top-Right Translucent Control Bar (mirrors CV Studio zoom bar) */}
          <div
            className="no-print absolute top-3 right-3.5 z-20 flex items-center gap-1 bg-[#0B1F33]/82 backdrop-blur-md text-white rounded-lg px-2 py-1 shadow-md"
            role="group"
            aria-label="Contrôle de l'aperçu"
          >
            <button
              type="button"
              onClick={() => setPreviewViewport('desktop')}
              title="Aperçu ordinateur"
              aria-label="Aperçu ordinateur"
              className={`h-6 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                previewViewport === 'desktop' ? 'bg-white/24 text-white' : 'text-white/75 hover:bg-white/12'
              }`}
            >
              <Monitor size={12} />
              <span className="hidden sm:inline">PC</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewViewport('tablet')}
              title="Aperçu tablette"
              aria-label="Aperçu tablette"
              className={`h-6 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                previewViewport === 'tablet' ? 'bg-white/24 text-white' : 'text-white/75 hover:bg-white/12'
              }`}
            >
              <Tablet size={12} />
              <span className="hidden sm:inline">Tablette</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewViewport('mobile')}
              title="Aperçu mobile"
              aria-label="Aperçu mobile"
              className={`h-6 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                previewViewport === 'mobile' ? 'bg-white/24 text-white' : 'text-white/75 hover:bg-white/12'
              }`}
            >
              <Smartphone size={12} />
              <span className="hidden sm:inline">Mobile</span>
            </button>
            <span className="text-white/30 text-[10px] px-0.5" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              title="Plein écran"
              aria-label="Aperçu plein écran"
              className="w-6 h-6 rounded-md bg-white/12 hover:bg-white/24 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Maximize2 size={11} />
            </button>
            {existingForSelected && (
              <a
                href={`/?cv=${encodeURIComponent(existingForSelected.slug)}`}
                title="Ouvrir le lien public"
                aria-label="Ouvrir le lien public"
                className="w-6 h-6 rounded-md bg-white/12 hover:bg-white/24 flex items-center justify-center transition-colors"
              >
                <ExternalLink size={11} />
              </a>
            )}
          </div>

          {/* Scrollable Centered Preview Stage */}
          <div className="flex-1 min-h-0 overflow-auto px-3 sm:px-6 pt-14 pb-10 flex justify-center items-start">
            {previewDoc ? (
              <div
                className={`${previewFrameClass} bg-white rounded-xl shadow-xl shadow-[#0B1F33]/12 border border-[#C3D3E3] overflow-hidden transition-all shrink-0`}
              >
                {selectedTheme === 'classic-a4' ? (
                  <div className="p-4 overflow-x-auto flex flex-col items-center bg-[#EFF4FA]">
                    <CVRenderer doc={previewDoc} />
                    <ClassicA4ProjectsShowcase
                      doc={previewDoc}
                      showContact={showContact}
                      editMode
                      onEditProjects={() => {
                        setStudioTab('contenu');
                        setEditorExternalTab('projects');
                      }}
                    />
                  </div>
                ) : previewViewport === 'desktop' ? (
                  <PortfolioRenderer
                    doc={previewDoc}
                    themeId={selectedTheme}
                    showContact={showContact}
                    editMode
                    onSelectSection={handleJumpToSection}
                    onUploadHeroFile={(file) => void handleQuickHeroUpload(file)}
                    heroUploading={heroUploading}
                  />
                ) : (
                  <ResponsivePreviewFrame
                    width={previewViewport === 'mobile' ? 390 : 768}
                    title={`Aperçu ${previewViewport === 'mobile' ? 'mobile' : 'tablette'} du CV en ligne`}
                  >
                    <PortfolioRenderer
                      doc={previewDoc}
                      themeId={selectedTheme}
                      showContact={showContact}
                      editMode
                      onSelectSection={handleJumpToSection}
                      onUploadHeroFile={(file) => void handleQuickHeroUpload(file)}
                      heroUploading={heroUploading}
                    />
                  </ResponsivePreviewFrame>
                )}
              </div>
            ) : (
              <div className="my-auto p-8 rounded-2xl bg-white border border-[#DCE7F0] text-center space-y-3 max-w-sm">
                <Globe size={24} className="mx-auto text-[#0057B8]" />
                <p className="text-sm font-bold text-[#0B1F33]">Aucun CV sélectionné</p>
                <p className="text-xs text-[#5B7083]">
                  Créez un CV dans le Studio pour prévisualiser et publier sa version en ligne.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Fullscreen Preview Modal */}
      {previewOpen && previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F33]/65 backdrop-blur-xs flex flex-col p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu du CV en ligne"
        >
          <div className="bg-white rounded-t-2xl border border-[#DCE7F0] px-4 sm:px-5 h-14 flex items-center justify-between gap-3 shrink-0">
            <span className="text-sm font-bold text-[#0B1F33] truncate">
              Aperçu : {PORTFOLIO_TEMPLATES.find((t) => t.id === selectedTheme)?.name}
            </span>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className={`h-8 w-8 rounded-lg hover:bg-[#F1F5F9] text-[#475569] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
              aria-label="Fermer l’aperçu"
            >
              <X size={18} />
            </button>
          </div>
          <div className="flex-1 overflow-auto bg-[#DCE5F0] rounded-b-2xl border-x border-b border-[#DCE7F0] flex justify-center p-2 sm:p-4">
            <div className={`${previewFrameClass} bg-white shadow-xl rounded-xl overflow-hidden h-fit`}>
              {selectedTheme === 'classic-a4' ? (
                <div className="p-4 overflow-x-auto flex flex-col items-center bg-[#EFF4FA]">
                  <CVRenderer doc={previewDoc} />
                  <ClassicA4ProjectsShowcase
                    doc={previewDoc}
                    showContact={showContact}
                    editMode
                    onEditProjects={() => {
                      setPreviewOpen(false);
                      setStudioTab('contenu');
                      setEditorExternalTab('projects');
                    }}
                  />
                </div>
              ) : (
                <PortfolioRenderer
                  doc={previewDoc}
                  themeId={selectedTheme}
                  showContact={showContact}
                  editMode
                  onSelectSection={(secId) => {
                    setPreviewOpen(false);
                    handleJumpToSection(secId);
                  }}
                  onUploadHeroFile={(file) => void handleQuickHeroUpload(file)}
                  heroUploading={heroUploading}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
