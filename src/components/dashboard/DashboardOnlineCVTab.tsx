import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Link2,
  Loader2,
  Lock,
  Mail,
  Monitor,
  Palette,
  Pencil,
  RefreshCw,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { OnlineCVRecord, PortfolioData, PortfolioThemeId } from '../../types/wemantche';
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
import { PortfolioContentEditor, PortfolioEditorTab } from './PortfolioContentEditor';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { CVRenderer } from '../renderers/CVRenderer';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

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
      <div className="h-16 rounded-lg bg-[#0D0E0D] border border-white/10 overflow-hidden flex flex-col">
        <div className="bg-white rounded-b-[10px] px-2 pt-1.5 pb-2 space-y-1">
          <div className="h-2 w-full rounded-full bg-[#0D0E0D]" />
          <div className="flex items-center justify-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-[#F6D91A]" />
            <div className="h-1.5 w-10 rounded-full bg-[#0D0E0D]" />
          </div>
        </div>
        <div className="flex-1 px-2 flex items-center justify-between gap-1">
          <div className="h-3 flex-1 rounded bg-[#242624]" />
          <div className="h-3 w-5 rounded bg-[#F6D91A]" />
        </div>
      </div>
    );
  }
  if (template.id === 'designer-amber') {
    return (
      <div className="h-16 rounded-lg bg-[#FBF8F1] border border-[#E7E0D3] overflow-hidden flex flex-col justify-between">
        <div className="p-1.5 space-y-1">
          <div className="h-2 w-full rounded-full bg-[#16120E]" />
          <div className="flex items-center justify-center gap-1 pt-0.5">
            <div className="h-1.5 w-5 rounded-full bg-[#16120E]" />
            <div className="h-1.5 w-7 rounded-full bg-[#F59E0B]" />
          </div>
          <div className="mx-auto w-6 h-4 rounded-t-full bg-[#DFD5C0]" />
        </div>
        <div className="h-2.5 bg-[#16120E] border-t-2 border-[#F59E0B]" />
      </div>
    );
  }
  if (template.id === 'dev-minimal') {
    return (
      <div className="h-16 rounded-lg bg-[#ECEBE6] border border-[#DFDDD6] p-1.5 flex">
        <div className="w-full bg-[#FAF9F6] rounded border border-[#DFDDD6] p-1.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="h-1.5 w-10 rounded-sm bg-[#111827]" />
              <div className="h-1 w-7 rounded-full bg-[#9CA3AF]" />
            </div>
            <div className="w-4 h-4 rounded-full bg-[#D6D3CB]" />
          </div>
          <div className="grid grid-cols-3 gap-1">
            <div className="h-3 rounded-[2px] bg-[#E5E3DD]" />
            <div className="h-3 rounded-[2px] bg-[#E5E3DD]" />
            <div className="h-3 rounded-[2px] bg-[#E5E3DD]" />
          </div>
        </div>
      </div>
    );
  }
  if (template.id === 'uiux-sunny') {
    return (
      <div className="h-16 rounded-lg bg-white border border-[#E2E8F0] p-2 flex flex-col justify-between overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex -space-x-1">
            <div className="w-2.5 h-2.5 rounded-full bg-[#FACC15]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#1D8BF1]" />
          </div>
          <div className="h-2 w-6 rounded-full bg-[#FACC15]" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1 flex-1">
            <div className="h-1.5 w-9 rounded-full bg-[#EAB308]" />
            <div className="h-1 w-11 rounded-full bg-[#CBD5E1]" />
          </div>
          <div className="w-6 h-6 rounded-md bg-[#1D8BF1]" />
        </div>
      </div>
    );
  }
  // classic-a4
  return (
    <div className="h-16 rounded-lg bg-[#EFF4FA] border border-[#DCE5F0] p-1.5 flex items-center justify-center overflow-hidden">
      <div className="w-10 h-full bg-white border border-[#CBD5E1] shadow-2xs p-1 space-y-1">
        <div className="h-2 w-full rounded-[2px] bg-[#0B1F33]" />
        <div className="grid grid-cols-3 gap-0.5 pt-0.5">
          <div className="col-span-1 h-5 bg-[#EAF2F8] rounded-[1px]" />
          <div className="col-span-2 space-y-0.5">
            <div className="h-1 bg-[#CBD5E1] rounded-full" />
            <div className="h-1 bg-[#E2E8F0] rounded-full" />
            <div className="h-1 bg-[#E2E8F0] rounded-full" />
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
    updateCvById,
    listOnlineCvs,
    saveOnlineCv,
    deleteOnlineCv,
    uploadPortfolioImage,
    notify,
  } = useWemantche();

  const [onlineCvs, setOnlineCvs] = useState<OnlineCVRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const [selectedCvId, setSelectedCvId] = useState<string>(activeCv?.id || cvList[0]?.id || '');
  const [selectedTheme, setSelectedTheme] = useState<PortfolioThemeId>(() =>
    resolvePortfolioTheme(activeCv || cvList[0])
  );
  const [slugInput, setSlugInput] = useState<string>('');
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [showContact, setShowContact] = useState<boolean>(true);
  const [allowPdfDownload, setAllowPdfDownload] = useState<boolean>(true);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [splitPreview, setSplitPreview] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [editorExternalTab, setEditorExternalTab] = useState<PortfolioEditorTab | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [historyPast, setHistoryPast] = useState<PortfolioData[]>([]);
  const [historyFuture, setHistoryFuture] = useState<PortfolioData[]>([]);
  const [heroUploading, setHeroUploading] = useState(false);

  const selectedCv = useMemo(
    () => cvList.find((c) => c.id === selectedCvId) || cvList[0] || null,
    [cvList, selectedCvId]
  );

  const existingForSelected = useMemo(
    () => onlineCvs.find((item) => item.cvId === selectedCv?.id) || null,
    [onlineCvs, selectedCv]
  );

  const listOnlineCvsRef = React.useRef(listOnlineCvs);
  listOnlineCvsRef.current = listOnlineCvs;

  const fetchList = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const items = await listOnlineCvsRef.current();
      setOnlineCvs(items);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Impossible de charger vos portfolios en ligne.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (!selectedCv) return;
    const match = onlineCvs.find((item) => item.cvId === selectedCv.id);
    if (match) {
      setSlugInput(match.slug);
      setIsPublic(match.isPublic);
      setShowContact(match.showContact);
      setAllowPdfDownload(match.allowPdfDownload);
    } else if (!slugInput) {
      const base = selectedCv.personal.fullName || selectedCv.docTitle || 'mon-portfolio';
      setSlugInput(sanitizeSlugPreview(base));
      setIsPublic(true);
      setShowContact(true);
      setAllowPdfDownload(true);
    }
    setSelectedTheme(resolvePortfolioTheme(selectedCv));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCvId, onlineCvs.length]);

  const cleanSlug = sanitizeSlugPreview(slugInput);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const liveUrl = cleanSlug
    ? `${origin}/?cv=${encodeURIComponent(cleanSlug)}`
    : `${origin}/?cv=mon-portfolio`;

  const totalViews = useMemo(
    () => onlineCvs.reduce((sum, item) => sum + (item.viewsCount || 0), 0),
    [onlineCvs]
  );
  const activeCount = useMemo(
    () => onlineCvs.filter((item) => item.isPublic).length,
    [onlineCvs]
  );

  const handleSelectCv = (id: string) => {
    setSelectedCvId(id);
    const doc = cvList.find((c) => c.id === id);
    const match = onlineCvs.find((item) => item.cvId === id);
    if (match) {
      setSlugInput(match.slug);
      setIsPublic(match.isPublic);
      setShowContact(match.showContact);
      setAllowPdfDownload(match.allowPdfDownload);
    } else {
      const base = doc?.personal.fullName || doc?.docTitle || 'mon-portfolio';
      setSlugInput(sanitizeSlugPreview(base));
      setIsPublic(true);
      setShowContact(true);
      setAllowPdfDownload(true);
    }
    setSelectedTheme(resolvePortfolioTheme(doc));
  };

  const handleChooseTheme = (themeId: PortfolioThemeId) => {
    setSelectedTheme(themeId);
    if (selectedCv) {
      updateCvById(selectedCv.id, (prev) => ({
        ...prev,
        portfolioTheme: themeId,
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

  const handleJumpToSection = useCallback((sectionId: string) => {
    setSelectedSectionId(sectionId);
    setEditorExternalTab('sections');
    window.setTimeout(() => setEditorExternalTab(null), 100);
  }, []);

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

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCv) {
      notify('Créez d’abord un CV dans le Studio avant de le publier.', 'error');
      return;
    }
    if (cleanSlug.length < 3) {
      notify('Le lien personnalisé doit contenir au moins 3 caractères.', 'error');
      return;
    }
    setSaving(true);
    try {
      const snapshotWithPortfolio = {
        ...selectedCv,
        portfolioTheme: selectedTheme,
        portfolioData: portfolioData ? { ...portfolioData, themeId: selectedTheme } : undefined,
      };
      const saved = await saveOnlineCv({
        cv: snapshotWithPortfolio,
        slug: cleanSlug,
        isPublic,
        showContact,
        allowPdfDownload,
      });
      setOnlineCvs((prev) => {
        const idx = prev.findIndex((item) => item.cvId === saved.cvId || item.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      setSlugInput(saved.slug);
      notify(
        saved.isPublic
          ? 'Votre portfolio en ligne est publié et prêt à être partagé.'
          : 'Paramètres mis à jour (portfolio passé en privé).',
        'success'
      );
    } catch (err: unknown) {
      notify(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la publication du portfolio en ligne.',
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
      notify('Lien du portfolio copié.', 'success');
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
      notify('Portfolio en ligne retiré.', 'info');
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Impossible de supprimer ce portfolio.',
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

  return (
    <div className="space-y-6">
      {/* Compact metrics row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-[#5B7083]">Portfolios publiés</div>
            <div className="text-2xl font-bold text-[#0B1F33] font-mono tabular-nums">
              {onlineCvs.length}
            </div>
            <div className="text-[11px] text-[#64748B]">
              {activeCount} actif{activeCount > 1 ? 's' : ''} en accès public
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
            <Globe size={18} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-[#5B7083]">Vues totales</div>
            <div className="text-2xl font-bold text-[#0057B8] font-mono tabular-nums">
              {totalViews}
            </div>
            <div className="text-[11px] text-[#64748B]">
              Visites enregistrées sur vos liens
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
            <Eye size={18} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-[#5B7083]">Modèles de portfolio</div>
            <div className="text-2xl font-bold text-[#0B1F33] font-mono tabular-nums">
              {PORTFOLIO_TEMPLATES.length}
            </div>
            <div className="text-[11px] text-[#64748B]">
              4 portfolios interactifs + 1 feuille A4
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
            <Palette size={18} />
          </div>
        </div>
      </div>

      {/* Portfolio Template Picker */}
      <section className="bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#0B1F33] flex items-center gap-2">
              <Palette size={16} className="text-[#0057B8] shrink-0" />
              <span>Choisissez un modèle de portfolio</span>
            </h2>
            <p className="text-xs text-[#5B7083]">
              Transformez votre CV en vrai site portfolio responsive. L’export PDF reste toujours en format A4 propre.
            </p>
          </div>
          {previewDoc && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSplitPreview((v) => !v)}
                className={`h-9 px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                  splitPreview
                    ? 'border-[#0057B8] bg-[#0057B8] text-white'
                    : 'border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33]'
                }`}
              >
                <Columns2 size={14} />
                <span>{splitPreview ? 'Masquer l’aperçu' : 'Aperçu côte à côte'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className={`h-9 px-3.5 rounded-lg border border-[#0057B8]/30 bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Eye size={14} />
                <span>Plein écran</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {PORTFOLIO_TEMPLATES.map((tpl) => {
            const active = selectedTheme === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleChooseTheme(tpl.id)}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex flex-col gap-2.5 ${FOCUS_RING} ${
                  active
                    ? 'border-[#0057B8] bg-[#F4F8FF] ring-2 ring-[#0057B8]/20'
                    : 'border-[#DCE7F0] bg-white hover:border-[#94B8E0] hover:bg-[#FAFCFF]'
                }`}
              >
                <ThemeMiniPreview template={tpl} />
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-[#0B1F33] truncate">{tpl.name}</span>
                    {active && (
                      <span className="w-4 h-4 rounded-full bg-[#0057B8] text-white flex items-center justify-center shrink-0">
                        <Check size={10} />
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-[#0057B8] truncate">{tpl.tagline}</div>
                  <div className="text-[10px] text-[#64748B] line-clamp-2 leading-snug">
                    {tpl.audience}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dedicated Portfolio Section Editor & Live Split Preview */}
      {selectedCv && portfolioData && selectedTheme !== 'classic-a4' && (
        <div
          className={
            splitPreview
              ? 'grid grid-cols-1 xl:grid-cols-12 gap-5 items-start'
              : 'block'
          }
        >
          <div className={splitPreview ? 'xl:col-span-6' : ''}>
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
              externalTab={editorExternalTab}
              selectedSectionId={selectedSectionId}
              onSelectSectionId={setSelectedSectionId}
            />
          </div>
          {splitPreview && previewDoc && (
            <div className="xl:col-span-6 bg-white rounded-xl border border-[#DCE7F0] overflow-hidden xl:sticky xl:top-6 flex flex-col max-h-[82vh]">
              <div className="px-4 h-11 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0 bg-[#F8FAFC]">
                <span className="text-xs font-bold text-[#0B1F33] truncate">
                  Aperçu en direct (photo héro et sections modifiables au clic)
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Agrandir
                </button>
              </div>
              <div className="flex-1 overflow-auto bg-[#E2E8F0]">
                <PortfolioRenderer
                  doc={previewDoc}
                  themeId={selectedTheme}
                  showContact={showContact}
                  editMode
                  onSelectSection={handleJumpToSection}
                  onUploadHeroFile={(file) => void handleQuickHeroUpload(file)}
                  heroUploading={heroUploading}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Publish / Edit Form */}
        <form
          onSubmit={handlePublish}
          className="lg:col-span-5 bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4"
        >
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#0B1F33] flex items-center gap-2">
              <Globe size={16} className="text-[#0057B8] shrink-0" />
              <span>
                {existingForSelected ? 'Mettre à jour le portfolio' : 'Publier en portfolio en ligne'}
              </span>
            </h2>
            <p className="text-xs text-[#5B7083] leading-relaxed">
              Créez une adresse unique consultable sur ordinateur et mobile sans connexion.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="online-cv-select" className="block text-xs font-semibold text-[#0B1F33]">
              CV source
            </label>
            <select
              id="online-cv-select"
              value={selectedCv?.id || ''}
              onChange={(e) => handleSelectCv(e.target.value)}
              className={`w-full h-10 px-3 rounded-lg border border-[#DCE7F0] bg-[#F8FAFC] text-sm text-[#0B1F33] ${FOCUS_RING}`}
            >
              {cvList.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.docTitle || doc.personal.fullName || 'CV sans titre'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="online-cv-slug" className="block text-xs font-semibold text-[#0B1F33]">
              Lien personnalisé (slug)
            </label>
            <input
              id="online-cv-slug"
              type="text"
              value={slugInput}
              onChange={(e) => setSlugInput(e.target.value)}
              placeholder="ex: jean-dupont-finance"
              maxLength={60}
              className={`w-full h-10 px-3 rounded-lg border border-[#DCE7F0] bg-white text-sm text-[#0B1F33] font-mono ${FOCUS_RING}`}
            />
            <div className="px-3 py-2 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0] text-[11px] font-mono text-[#0057B8] break-all flex items-center gap-1.5">
              <Link2 size={12} className="shrink-0" />
              <span className="truncate">{liveUrl}</span>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="mt-0.5 accent-[#0057B8]"
              />
              <div className="text-xs leading-snug">
                <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                  {isPublic ? (
                    <Globe size={13} className="text-emerald-600" />
                  ) : (
                    <Lock size={13} className="text-[#64748B]" />
                  )}
                  <span>Portfolio accessible publiquement</span>
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  Décochez pour masquer temporairement le lien sans le supprimer.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={showContact}
                onChange={(e) => setShowContact(e.target.checked)}
                className="mt-0.5 accent-[#0057B8]"
              />
              <div className="text-xs leading-snug">
                <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                  <Mail size={13} className="text-[#0057B8]" />
                  <span>Afficher e-mail et téléphone</span>
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  Masque vos coordonnées directes sur la page publique si décoché.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={allowPdfDownload}
                onChange={(e) => setAllowPdfDownload(e.target.checked)}
                className="mt-0.5 accent-[#0057B8]"
              />
              <div className="text-xs leading-snug">
                <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                  <Download size={13} className="text-[#0057B8]" />
                  <span>Autoriser le téléchargement PDF A4</span>
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  Permet aux recruteurs d’imprimer votre CV A4 depuis le portfolio.
                </div>
              </div>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving || !selectedCv || cleanSlug.length < 3}
            className={`w-full h-10 rounded-lg bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />}
            <span>
              {existingForSelected
                ? 'Mettre à jour mon portfolio'
                : 'Publier mon portfolio'}
            </span>
          </button>
        </form>

        {/* Published Portfolios List */}
        <section className="lg:col-span-7 bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-[#0B1F33]">Mes portfolios publiés</h2>
              <p className="text-xs text-[#5B7083]">
                Chaque mise à jour applique instantanément votre modèle et vos modifications.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchList()}
              disabled={loading}
              className={`h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center">
              <Loader2 size={22} className="text-[#0057B8] animate-spin" />
            </div>
          ) : loadError ? (
            <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-2.5">
              <div className="text-sm font-semibold text-amber-900">
                Impossible de charger vos portfolios en ligne
              </div>
              <p className="text-xs text-amber-800 max-w-md mx-auto leading-relaxed">
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => void fetchList()}
                className={`h-8 px-3 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <RefreshCw size={13} />
                <span>Réessayer</span>
              </button>
            </div>
          ) : onlineCvs.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-2">
              <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center mx-auto">
                <Globe size={18} />
              </div>
              <div className="text-sm font-semibold text-[#0B1F33]">
                Aucun portfolio publié pour le moment
              </div>
              <p className="text-xs text-[#5B7083] max-w-sm mx-auto">
                Choisissez un modèle ci-dessus, personnalisez votre lien et cliquez sur « Publier mon portfolio ».
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
              {onlineCvs.map((item) => {
                const isCopied = copiedSlug === item.slug;
                const isDeleting = deletingId === item.id;
                const itemUrl = `/?cv=${encodeURIComponent(item.slug)}`;
                const matchedCv = cvList.find((c) => c.id === item.cvId);
                const tplName =
                  PORTFOLIO_TEMPLATES.find(
                    (t) => t.id === resolvePortfolioTheme(matchedCv)
                  )?.name || 'Agence Noire & Jaune';
                return (
                  <li key={item.id} className="p-4 bg-white hover:bg-[#F8FAFC] transition-colors space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-[#0B1F33] truncate">
                            {item.title}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                              item.isPublic
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {item.isPublic ? <Eye size={11} /> : <EyeOff size={11} />}
                            {item.isPublic ? 'Public' : 'Privé'}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#EAF2F8] text-[#0057B8]">
                            {tplName}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-[#0057B8] break-all">
                          {origin}
                          {itemUrl}
                        </div>
                        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#0B1F33] font-semibold">
                            <Eye size={12} className="text-[#0057B8]" />
                            {item.viewsCount} vue{item.viewsCount > 1 ? 's' : ''}
                          </span>
                          <span>
                            {item.showContact ? 'Contact visible' : 'Contact masqué'}
                          </span>
                          <span>
                            {item.allowPdfDownload ? 'PDF A4 autorisé' : 'PDF désactivé'}
                          </span>
                          <span>
                            Mis à jour le {new Date(item.updatedAt).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(item.slug)}
                        className={`h-8 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#EAF2F8] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        {isCopied ? (
                          <Check size={13} className="text-emerald-600" />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>{isCopied ? 'Copié' : 'Copier le lien'}</span>
                      </button>

                      <a
                        href={itemUrl}
                        className={`h-8 px-3 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${FOCUS_RING}`}
                      >
                        <ExternalLink size={13} />
                        <span>Ouvrir</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleSelectCv(item.cvId)}
                        className={`h-8 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F1F5F9] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        <Pencil size={13} />
                        <span>Modifier</span>
                      </button>

                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleDelete(item)}
                        className={`h-8 px-3 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors sm:ml-auto disabled:opacity-60 ${FOCUS_RING}`}
                      >
                        {isDeleting ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Trash2 size={13} />
                        )}
                        <span>Retirer</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Live Portfolio Preview Modal */}
      {previewOpen && previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F33]/65 backdrop-blur-xs flex flex-col p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu du portfolio en ligne"
        >
          <div className="bg-white rounded-t-2xl border border-[#DCE7F0] px-4 sm:px-5 h-14 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-sm font-bold text-[#0B1F33] truncate">
                Aperçu : {PORTFOLIO_TEMPLATES.find((t) => t.id === selectedTheme)?.name}
              </span>
              <div className="hidden sm:inline-flex items-center p-0.5 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0]">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    previewViewport === 'desktop'
                      ? 'bg-white text-[#0B1F33] shadow-2xs'
                      : 'text-[#5B7083]'
                  }`}
                >
                  <Monitor size={13} />
                  <span>PC</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('tablet')}
                  className={`h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    previewViewport === 'tablet'
                      ? 'bg-white text-[#0B1F33] shadow-2xs'
                      : 'text-[#5B7083]'
                  }`}
                >
                  <Tablet size={13} />
                  <span>Tablette</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    previewViewport === 'mobile'
                      ? 'bg-white text-[#0B1F33] shadow-2xs'
                      : 'text-[#5B7083]'
                  }`}
                >
                  <Smartphone size={13} />
                  <span>Mobile</span>
                </button>
              </div>
            </div>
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
            <div
              className={`bg-white shadow-xl rounded-xl overflow-hidden transition-all h-fit ${
                previewViewport === 'mobile'
                  ? 'w-[390px] max-w-full'
                  : previewViewport === 'tablet'
                    ? 'w-[768px] max-w-full'
                    : 'w-full max-w-6xl'
              }`}
            >
              {selectedTheme === 'classic-a4' ? (
                <div className="p-4 overflow-x-auto flex justify-center bg-[#EFF4FA]">
                  <CVRenderer doc={previewDoc} />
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
