import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Camera,
  FolderKanban,
  ImagePlus,
  LayoutList,
  Loader2,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
  Undo2,
  Upload,
  Users,
} from 'lucide-react';
import {
  CVDocument,
  PortfolioData,
  PortfolioExpertItem,
  PortfolioGalleryImage,
  PortfolioImageSlot,
  PortfolioServiceItem,
  PortfolioStyleConfig,
  PortfolioTestimonialItem,
  PortfolioThemeId,
} from '../../types/wemantche';
import {
  buildDefaultPortfolioDataFromCv,
  compressPortfolioImage,
  getSlotImageUrl,
  makePortfolioId,
  MAX_PORTFOLIO_IMAGES,
  MAX_PORTFOLIO_PROJECTS,
  PORTFOLIO_IMAGE_SLOT_LABELS,
  safeImageSrc,
  upsertHeroGalleryImage,
} from '../../utils/portfolioHelpers';
import {
  buildDefaultSectionsFromPortfolio,
  createPortfolioSection,
  getDefaultStyleForTheme,
  syncLegacyFromSections,
} from '../../utils/portfolioSchema';
import { getUnifiedProjects, UnifiedProjectEntry } from '../../utils/portfolioUnified';
import { PortfolioThemePanel } from './PortfolioThemePanel';
import { PortfolioSectionsManager } from './PortfolioSectionsManager';

export type PortfolioEditorTab =
  | 'theme'
  | 'sections'
  | 'presentation'
  | 'stats'
  | 'services'
  | 'projects'
  | 'social-proof'
  | 'gallery';

interface PortfolioContentEditorProps {
  cv: CVDocument;
  themeId: PortfolioThemeId;
  data: PortfolioData;
  onChange: (next: PortfolioData) => void;
  onSelectTheme?: (themeId: PortfolioThemeId) => void;
  onUploadImage: (dataUrl: string) => Promise<{ url: string; storage: 'upload' | 'inline' }>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  externalTab?: PortfolioEditorTab | null;
  selectedSectionId?: string | null;
  onSelectSectionId?: (id: string | null) => void;
  embedded?: boolean;
  visibleTabs?: PortfolioEditorTab[];
  hideHeroStrip?: boolean;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';
const INPUT_CLS =
  `w-full h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] ${FOCUS_RING}`;
const TEXTAREA_CLS =
  `w-full px-3 py-2 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] leading-relaxed ${FOCUS_RING}`;

const SERVICE_ICON_OPTIONS: { value: PortfolioServiceItem['icon']; label: string }[] = [
  { value: 'layout', label: 'Interface / UI' },
  { value: 'palette', label: 'Design / Marque' },
  { value: 'code', label: 'Développement' },
  { value: 'smartphone', label: 'Mobile' },
  { value: 'layers', label: 'Architecture' },
  { value: 'sparkles', label: 'Stratégie' },
];

export function PortfolioContentEditor({
  cv,
  themeId,
  data,
  onChange,
  onSelectTheme,
  onUploadImage,
  onNotify,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  externalTab = null,
  selectedSectionId = null,
  onSelectSectionId,
  embedded = false,
  visibleTabs,
  hideHeroStrip = false,
}: PortfolioContentEditorProps) {
  const [activeTab, setActiveTab] = useState<PortfolioEditorTab>('theme');
  const [localSectionId, setLocalSectionId] = useState<string | null>(selectedSectionId);
  const [uploading, setUploading] = useState(false);
  const [heroUploading, setHeroUploading] = useState(false);
  const [projectUploadingId, setProjectUploadingId] = useState<string | null>(null);
  const [openAddSectionSignal, setOpenAddSectionSignal] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const heroFileInputRef = useRef<HTMLInputElement | null>(null);
  const projectFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  React.useEffect(() => {
    if (externalTab) setActiveTab(externalTab);
  }, [externalTab]);

  React.useEffect(() => {
    if (selectedSectionId) setLocalSectionId(selectedSectionId);
  }, [selectedSectionId]);

  const currentSectionId = selectedSectionId ?? localSectionId;
  const handleSelectSection = (id: string | null) => {
    setLocalSectionId(id);
    onSelectSectionId?.(id);
  };

  const imageCount = data.galleryImages.length;
  const remainingSlots = Math.max(0, MAX_PORTFOLIO_IMAGES - imageCount);

  const updateField = <K extends keyof PortfolioData>(key: K, value: PortfolioData[K]) => {
    const next: PortfolioData = { ...data, [key]: value };
    if (
      key === 'stats' ||
      key === 'services' ||
      key === 'experts' ||
      key === 'testimonials'
    ) {
      const targetType =
        key === 'experts' ? 'team' : key;
      const syncedSections = (next.sections || []).map((sec) =>
        sec.type === targetType ? { ...sec, data: { ...sec.data, items: value } } : sec
      );
      next.sections = syncedSections;
    }
    onChange(next);
  };

  const handleResetFromCv = (scope: 'all' | 'services' | 'stats' | 'projects' = 'all') => {
    const fresh = buildDefaultPortfolioDataFromCv(cv, themeId);
    if (scope === 'all') {
      const preserved: PortfolioData = {
        ...fresh,
        galleryImages: data.galleryImages,
        style: data.style || getDefaultStyleForTheme(themeId),
      };
      preserved.sections = buildDefaultSectionsFromPortfolio(cv, preserved);
      onChange(preserved);
      onNotify('Contenu réinitialisé depuis votre CV (images et thème conservés).', 'info');
      return;
    }
    if (scope === 'services') {
      updateField('services', fresh.services);
      onNotify('Services synchronisés depuis vos compétences CV.', 'info');
    } else if (scope === 'stats') {
      updateField('stats', fresh.stats);
      onNotify('Chiffres clés recalculés depuis votre CV.', 'info');
    } else if (scope === 'projects') {
      const imported: UnifiedProjectEntry[] = (cv.projects || [])
        .slice(0, MAX_PORTFOLIO_PROJECTS)
        .map((p, idx) => ({
          id: p.id || makePortfolioId('proj'),
          title: p.title || `Projet ${idx + 1}`,
          description: p.description || '',
          role: p.role || '',
          period: p.period || '',
          category: fresh.projectMeta[p.id]?.category || 'Projet',
          linkUrl: data.projectMeta[p.id]?.linkUrl || '',
          imageId: data.projectMeta[p.id]?.imageId || '',
          imageUrl: data.projectMeta[p.id]?.imageUrl || null,
          tags: data.projectMeta[p.id]?.tags || fresh.projectMeta[p.id]?.tags || [],
        }));
      commitPortfolioProjects(imported, data.projectMeta);
      onNotify(
        imported.length > 0
          ? `${imported.length} projet(s) importé(s) depuis votre CV.`
          : 'Aucun projet trouvé dans le CV source.',
        'info'
      );
    }
  };

  const unifiedProjects = getUnifiedProjects(data, cv);

  const commitPortfolioProjects = (
    nextProjects: UnifiedProjectEntry[],
    baseMeta: PortfolioData['projectMeta'] = data.projectMeta
  ) => {
    const capped = nextProjects.slice(0, MAX_PORTFOLIO_PROJECTS);
    const nextMeta: PortfolioData['projectMeta'] = { ...baseMeta };
    const serializedItems = capped.map((proj) => {
      const cleanImg = safeImageSrc(proj.imageUrl || undefined) || undefined;
      nextMeta[proj.id] = {
        projectId: proj.id,
        title: proj.title,
        description: proj.description,
        role: proj.role || '',
        period: proj.period || '',
        category: proj.category || 'Projet',
        linkUrl: proj.linkUrl || '',
        imageId: proj.imageId || '',
        ...(cleanImg ? { imageUrl: cleanImg } : {}),
        tags: proj.tags || [],
      };
      return {
        id: proj.id,
        title: proj.title,
        description: proj.description,
        role: proj.role || '',
        period: proj.period || '',
        category: proj.category || 'Projet',
        linkUrl: proj.linkUrl || '',
        imageId: proj.imageId || '',
        ...(cleanImg ? { imageUrl: cleanImg } : {}),
        tags: proj.tags || [],
      };
    });

    const currentSections =
      Array.isArray(data.sections) && data.sections.length > 0
        ? data.sections
        : buildDefaultSectionsFromPortfolio(cv, data);
    const hasProjectsSection = currentSections.some((sec) => sec.type === 'projects');

    const nextSections = hasProjectsSection
      ? currentSections.map((sec) =>
          sec.type === 'projects'
            ? {
                ...sec,
                enabled: capped.length > 0 ? true : sec.enabled,
                data: { ...sec.data, managed: true, items: serializedItems },
              }
            : sec
        )
      : [
          ...currentSections,
          createPortfolioSection('projects', currentSections.length, {
            id: 'sec-core-projects',
            enabled: true,
            data: { managed: true, items: serializedItems },
            portfolioData: data,
            cv,
          }),
        ];

    onChange({
      ...data,
      projectMeta: nextMeta,
      sections: nextSections,
    });
  };

  const handleAddProject = () => {
    if (unifiedProjects.length >= MAX_PORTFOLIO_PROJECTS) {
      onNotify(`Limite atteinte : maximum ${MAX_PORTFOLIO_PROJECTS} projets.`, 'error');
      return;
    }
    const newProj: UnifiedProjectEntry = {
      id: makePortfolioId('proj'),
      title: `Nouveau projet ${unifiedProjects.length + 1}`,
      description: '',
      role: '',
      period: String(new Date().getFullYear()),
      category: 'Projet',
      linkUrl: '',
      imageId: '',
      imageUrl: null,
      tags: [],
    };
    commitPortfolioProjects([...unifiedProjects, newProj]);
    onNotify('Projet ajouté. Complétez le titre, l’image et la description.', 'success');
  };

  const handleUpdateProject = (projectId: string, patch: Partial<UnifiedProjectEntry>) => {
    commitPortfolioProjects(
      unifiedProjects.map((proj) => (proj.id === projectId ? { ...proj, ...patch } : proj))
    );
  };

  const handleDeleteProject = (projectId: string) => {
    const nextMeta = { ...data.projectMeta };
    delete nextMeta[projectId];
    commitPortfolioProjects(
      unifiedProjects.filter((proj) => proj.id !== projectId),
      nextMeta
    );
    onNotify('Projet retiré de votre CV en ligne.', 'info');
  };

  const handleMoveProject = (projectId: string, direction: 'up' | 'down') => {
    const idx = unifiedProjects.findIndex((p) => p.id === projectId);
    if (idx < 0) return;
    const target = direction === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= unifiedProjects.length) return;
    const next = [...unifiedProjects];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    commitPortfolioProjects(next);
  };

  const handleProjectImageUpload = async (projectId: string, file: File | null | undefined) => {
    if (!file) return;
    setProjectUploadingId(projectId);
    try {
      const compressed = await compressPortfolioImage(file);
      const uploaded = await onUploadImage(compressed);
      handleUpdateProject(projectId, { imageUrl: uploaded.url, imageId: '' });
      onNotify('Image du projet importée avec succès.', 'success');
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : 'Erreur lors de l’import de l’image du projet.',
        'error'
      );
    } finally {
      setProjectUploadingId(null);
      const inputEl = projectFileInputRefs.current[projectId];
      if (inputEl) inputEl.value = '';
    }
  };

  const currentStyle: PortfolioStyleConfig = data.style || getDefaultStyleForTheme(themeId);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (remainingSlots <= 0) {
      onNotify(`Limite atteinte : maximum ${MAX_PORTFOLIO_IMAGES} images par portfolio.`, 'error');
      return;
    }

    const batch = Array.from(files).slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      onNotify(
        `Seulement ${remainingSlots} image(s) restante(s) : les ${batch.length} premières sont importées.`,
        'info'
      );
    }

    setUploading(true);
    const added: PortfolioGalleryImage[] = [];
    let inlineFallbackCount = 0;

    try {
      for (let i = 0; i < batch.length; i += 1) {
        const file = batch[i];
        try {
          const compressed = await compressPortfolioImage(file);
          const uploaded = await onUploadImage(compressed);
          if (uploaded.storage === 'inline') {
            inlineFallbackCount += 1;
          }
          const cleanLabel = file.name.replace(/\.[^.]+$/, '').slice(0, 500) || `Image ${imageCount + i + 1}`;
          added.push({
            id: makePortfolioId('img'),
            label: cleanLabel,
            url: uploaded.url,
            storage: uploaded.storage,
            slot: imageCount === 0 && i === 0 ? 'hero' : 'unassigned',
          });
        } catch (err: unknown) {
          onNotify(
            err instanceof Error ? err.message : `Erreur sur le fichier ${file.name}.`,
            'error'
          );
        }
      }

      if (added.length > 0) {
        updateField('galleryImages', [...data.galleryImages, ...added].slice(0, MAX_PORTFOLIO_IMAGES));
        if (inlineFallbackCount > 0 && inlineFallbackCount === added.length) {
          onNotify(
            `${added.length} image(s) ajoutée(s) en mode compressé intégré.`,
            'success'
          );
        } else {
          onNotify(`${added.length} image(s) ajoutée(s) à votre galerie.`, 'success');
        }
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const customHeroImage = data.galleryImages.find((img) => img.slot === 'hero' && safeImageSrc(img.url)) || null;
  const effectiveHeroSrc = getSlotImageUrl(data, cv, 'hero', { allowCvPhotoFallback: true });

  const handleHeroFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setHeroUploading(true);
    try {
      const compressed = await compressPortfolioImage(file);
      const uploaded = await onUploadImage(compressed);
      const result = upsertHeroGalleryImage(data.galleryImages, uploaded, file.name);
      if (!result.ok) {
        onNotify(result.error, 'error');
        return;
      }
      updateField('galleryImages', result.next);
      onNotify('Photo principale du héro importée avec succès.', 'success');
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : 'Erreur lors de l’import de la photo héro.',
        'error'
      );
    } finally {
      setHeroUploading(false);
      if (heroFileInputRef.current) heroFileInputRef.current.value = '';
    }
  };

  const handleRemoveHeroImage = () => {
    if (!customHeroImage) return;
    updateField(
      'galleryImages',
      data.galleryImages.filter((img) => img.id !== customHeroImage.id)
    );
    onNotify('Photo du héro retirée.', 'info');
  };

  const sectionsCount = (data.sections || []).length;
  const tabs: { id: PortfolioEditorTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'theme', label: 'Thème & Style', icon: <Palette size={14} /> },
    {
      id: 'sections',
      label: 'Sections',
      icon: <LayoutList size={14} />,
      badge: `${sectionsCount}`,
    },
    {
      id: 'gallery',
      label: 'Galerie',
      icon: <ImagePlus size={14} />,
      badge: `${imageCount}/${MAX_PORTFOLIO_IMAGES}`,
    },
    { id: 'presentation', label: 'Présentation', icon: <Sparkles size={14} /> },
    { id: 'services', label: 'Services', icon: <Briefcase size={14} /> },
    { id: 'stats', label: 'Chiffres clés', icon: <TrendingUp size={14} /> },
    {
      id: 'projects',
      label: 'Projets',
      icon: <FolderKanban size={14} />,
      badge: `${unifiedProjects.length}/${MAX_PORTFOLIO_PROJECTS}`,
    },
    { id: 'social-proof', label: 'Experts & Avis', icon: <Users size={14} /> },
  ];

  return (
    <section
      className={
        embedded
          ? 'space-y-4'
          : 'bg-white rounded-xl border border-[#DCE7F0] p-5 space-y-5'
      }
    >
      <div className="flex flex-col gap-3">
        {!embedded && (
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#0B1F33]">
              Studio de personnalisation du portfolio
            </h2>
            <p className="text-xs text-[#5B7083]">
              Importez votre photo de héro, changez le thème et ajoutez vos sections manuellement.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {(onUndo || onRedo) && (
            <div className="inline-flex items-center p-0.5 rounded-lg border border-[#DCE7F0] bg-[#F8FAFC] shrink-0">
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                title="Annuler (Ctrl+Z)"
                aria-label="Annuler la dernière modification"
                className={`h-7 px-2 rounded-md text-xs font-semibold text-[#0B1F33] hover:bg-white disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Undo2 size={13} />
                <span className="hidden sm:inline">Annuler</span>
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title="Rétablir (Ctrl+Y)"
                aria-label="Rétablir la modification"
                className={`h-7 px-2 rounded-md text-xs font-semibold text-[#0B1F33] hover:bg-white disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Redo2 size={13} />
                <span className="hidden sm:inline">Rétablir</span>
              </button>
            </div>
          )}

          <select
            aria-label="Synchroniser depuis le CV source"
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value as 'all' | 'services' | 'stats' | 'projects' | '';
              if (val) handleResetFromCv(val);
              e.target.value = '';
            }}
            className={`h-8 max-w-full px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
          >
            <option value="">Synchroniser depuis le CV…</option>
            <option value="all">Tout réinitialiser (garder images)</option>
            <option value="services">Services uniquement</option>
            <option value="stats">Chiffres clés uniquement</option>
            <option value="projects">Projets uniquement</option>
          </select>

          <button
            type="button"
            onClick={() => handleResetFromCv('all')}
            className={`h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            title="Réinitialiser tout depuis le CV"
          >
            <RotateCcw size={13} />
            <span className="hidden md:inline">Réinit.</span>
          </button>
        </div>
      </div>

      {/* Quick Hero Photo Import Strip */}
      {!hideHeroStrip && (
      <div className={`p-3 rounded-xl border border-[#DCE7F0] bg-[#F8FAFC] flex flex-col gap-3 ${embedded ? '' : 'sm:flex-row sm:items-center justify-between'}`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#DCE7F0] bg-white flex items-center justify-center shrink-0">
            {effectiveHeroSrc ? (
              <img
                src={effectiveHeroSrc}
                alt="Portrait du héro"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <Camera size={18} className="text-[#94A3B8]" />
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-bold text-[#0B1F33]">
              Photo principale (section Héro)
            </div>
            <div className="text-[11px] text-[#64748B] truncate">
              {customHeroImage
                ? `Photo importée : ${customHeroImage.label}`
                : effectiveHeroSrc
                  ? 'Photo de votre CV utilisée — importez une autre image pour la remplacer.'
                  : 'Importez votre photo pour l’afficher en grand dans le héro du modèle.'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={heroFileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => void handleHeroFileSelected(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={heroUploading}
            onClick={() => heroFileInputRef.current?.click()}
            className={`h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            {heroUploading ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Camera size={13} />
            )}
            <span>
              {heroUploading
                ? 'Import…'
                : customHeroImage
                  ? 'Changer la photo'
                  : 'Importer une photo'}
            </span>
          </button>
          {customHeroImage && (
            <button
              type="button"
              onClick={handleRemoveHeroImage}
              className={`h-8 px-2.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
              aria-label="Retirer la photo héro"
            >
              <Trash2 size={13} />
              <span className="hidden sm:inline">Retirer</span>
            </button>
          )}
        </div>
      </div>
      )}

      {/* Tabs (filtered or hidden when driven by parent Studio tab grid) */}
      {(!visibleTabs || visibleTabs.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-3">
          {(visibleTabs ? tabs.filter((t) => visibleTabs.includes(t.id)) : tabs).map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING} ${
                  active
                    ? 'bg-[#0057B8] text-white'
                    : 'bg-[#F4F8FC] text-[#334155] hover:bg-[#E7EFF8]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-[#0057B8]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}

          {!visibleTabs && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('sections');
                setOpenAddSectionSignal((n) => n + 1);
              }}
              aria-label="Ajouter une section"
              className={`h-8 px-3 rounded-lg border border-dashed border-[#0057B8]/50 bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors sm:ml-auto ${FOCUS_RING}`}
            >
              <Plus size={14} />
              <span>Section</span>
            </button>
          )}
        </div>
      )}

      {/* TAB: Theme & Style */}
      {activeTab === 'theme' && (
        <PortfolioThemePanel
          themeId={themeId}
          style={currentStyle}
          embedded={embedded}
          onChangeStyle={(nextStyle) => onChange({ ...data, style: nextStyle })}
          onApplyPreset={(nextThemeId, nextStyle) => {
            onSelectTheme?.(nextThemeId);
            onChange({ ...data, themeId: nextThemeId, style: nextStyle });
            onNotify('Préréglage de design appliqué.', 'success');
          }}
        />
      )}

      {/* TAB: Sections Manager */}
      {activeTab === 'sections' && (
        <PortfolioSectionsManager
          cv={cv}
          data={data}
          embedded={embedded}
          selectedSectionId={currentSectionId}
          onSelectSection={handleSelectSection}
          onChangeData={(next) => {
            onChange(
              next.sections ? syncLegacyFromSections(next, next.sections) : next
            );
          }}
          onNotify={onNotify}
          autoOpenAddSignal={openAddSectionSignal}
          onJumpToCoreTab={(tabId) => setActiveTab(tabId)}
        />
      )}

      {/* TAB: Gallery (max 8 images) */}
      {activeTab === 'gallery' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-[#0B1F33]">
                Images importées :{' '}
                <span className="font-mono tabular-nums text-[#0057B8]">
                  {imageCount} / {MAX_PORTFOLIO_IMAGES}
                </span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Compression automatique JPG/WebP. Assignez chaque image à un emplacement ou directement à un projet.
              </p>
            </div>
            <div className="w-full sm:w-48 h-2 rounded-full bg-[#E2E8F0] overflow-hidden shrink-0">
              <div
                className="h-full bg-[#0057B8] transition-all"
                style={{ width: `${(imageCount / MAX_PORTFOLIO_IMAGES) * 100}%` }}
              />
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => void handleFilesSelected(e.target.files)}
          />

          <button
            type="button"
            disabled={uploading || remainingSlots <= 0}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full rounded-xl border-2 border-dashed p-6 flex flex-col items-center justify-center gap-2 transition-colors ${FOCUS_RING} ${
              remainingSlots <= 0
                ? 'border-[#CBD5E1] bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed'
                : 'border-[#94B8E0] bg-[#F4F8FF] hover:bg-[#EAF2FE] text-[#0057B8] cursor-pointer'
            }`}
          >
            {uploading ? (
              <Loader2 size={22} className="animate-spin" />
            ) : (
              <Upload size={22} />
            )}
            <span className="text-xs font-bold">
              {uploading
                ? 'Compression et import en cours…'
                : remainingSlots <= 0
                  ? `Quota maximum de ${MAX_PORTFOLIO_IMAGES} images atteint`
                  : `Importer des images (${remainingSlots} emplacement${remainingSlots > 1 ? 's' : ''} libre${remainingSlots > 1 ? 's' : ''})`}
            </span>
            <span className="text-[11px] text-[#64748B]">
              JPG, PNG ou WebP · redimensionnement et optimisation automatiques
            </span>
          </button>

          {data.galleryImages.length > 0 && (
            <div className={embedded ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'}>
              {data.galleryImages.map((img) => {
                const src = safeImageSrc(img.url);
                return (
                  <div
                    key={img.id}
                    className="rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[16/10] bg-[#E2E8F0] overflow-hidden">
                      {src && (
                        <img
                          src={src}
                          alt={img.label}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <span
                        className={`absolute top-1.5 left-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          img.storage === 'upload'
                            ? 'bg-[#0057B8]/90 text-white'
                            : 'bg-slate-800/80 text-white'
                        }`}
                      >
                        {img.storage === 'upload' ? 'Serveur' : 'Intégrée'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            'galleryImages',
                            data.galleryImages.filter((item) => item.id !== img.id)
                          )
                        }
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 hover:bg-red-50 text-red-600 flex items-center justify-center shadow-xs cursor-pointer"
                        aria-label={`Supprimer ${img.label}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="p-2.5 space-y-2">
                      <input
                        type="text"
                        value={img.label}
                        onChange={(e) =>
                          updateField(
                            'galleryImages',
                            data.galleryImages.map((item) =>
                              item.id === img.id ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Nom de l’image"
                        className={`w-full h-7 px-2 rounded border border-[#DCE7F0] bg-white text-[11px] text-[#0B1F33] ${FOCUS_RING}`}
                      />
                      <select
                        value={img.slot}
                        onChange={(e) =>
                          updateField(
                            'galleryImages',
                            data.galleryImages.map((item) =>
                              item.id === img.id
                                ? { ...item, slot: e.target.value as PortfolioImageSlot }
                                : item
                            )
                          )
                        }
                        className={`w-full h-7 px-2 rounded border border-[#DCE7F0] bg-white text-[11px] text-[#0B1F33] ${FOCUS_RING}`}
                      >
                        {(Object.keys(PORTFOLIO_IMAGE_SLOT_LABELS) as PortfolioImageSlot[]).map(
                          (slot) => (
                            <option key={slot} value={slot}>
                              {PORTFOLIO_IMAGE_SLOT_LABELS[slot]}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: Presentation */}
      {activeTab === 'presentation' && (
        <div className={embedded ? 'grid grid-cols-1 gap-3.5' : 'grid grid-cols-1 md:grid-cols-2 gap-4'}>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Titre principal (Héro)</span>
            <input
              type="text"
              value={data.headline}
              onChange={(e) => updateField('headline', e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Badge d’accroche</span>
            <input
              type="text"
              value={data.badgeLabel}
              onChange={(e) => updateField('badgeLabel', e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className={`space-y-1 ${embedded ? '' : 'md:col-span-2'}`}>
            <span className="text-[11px] font-semibold text-[#334155]">Sous-titre / Présentation courte</span>
            <textarea
              rows={2}
              value={data.subheadline}
              onChange={(e) => updateField('subheadline', e.target.value)}
              className={TEXTAREA_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Statut de disponibilité</span>
            <input
              type="text"
              value={data.availabilityText}
              onChange={(e) => updateField('availabilityText', e.target.value)}
              placeholder="ex: Ouvert aux opportunités"
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Signature manuscrite</span>
            <input
              type="text"
              value={data.signatureName}
              onChange={(e) => updateField('signatureName', e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className={`space-y-1 ${embedded ? '' : 'md:col-span-2'}`}>
            <span className="text-[11px] font-semibold text-[#334155]">Citation / Promesse clé</span>
            <input
              type="text"
              value={data.quoteText}
              onChange={(e) => updateField('quoteText', e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Bouton principal</span>
            <input
              type="text"
              value={data.ctaPrimaryLabel}
              onChange={(e) => updateField('ctaPrimaryLabel', e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Bouton secondaire</span>
            <input
              type="text"
              value={data.ctaSecondaryLabel}
              onChange={(e) => updateField('ctaSecondaryLabel', e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className={`space-y-1 ${embedded ? '' : 'md:col-span-2'}`}>
            <span className="text-[11px] font-semibold text-[#334155]">
              Bandeau de valeurs / mots-clés (séparés par des virgules)
            </span>
            <input
              type="text"
              value={data.valuesTicker.join(', ')}
              onChange={(e) =>
                updateField(
                  'valuesTicker',
                  e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              }
              className={INPUT_CLS}
            />
          </label>

          {/* Social links */}
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Lien LinkedIn</span>
            <input
              type="url"
              value={data.socialLinks.linkedin || ''}
              onChange={(e) =>
                updateField('socialLinks', { ...data.socialLinks, linkedin: e.target.value })
              }
              placeholder="https://linkedin.com/in/..."
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Lien GitHub</span>
            <input
              type="url"
              value={data.socialLinks.github || ''}
              onChange={(e) =>
                updateField('socialLinks', { ...data.socialLinks, github: e.target.value })
              }
              placeholder="https://github.com/..."
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Site web / Portfolio externe</span>
            <input
              type="url"
              value={data.socialLinks.website || ''}
              onChange={(e) =>
                updateField('socialLinks', { ...data.socialLinks, website: e.target.value })
              }
              placeholder="https://..."
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Behance / Dribbble</span>
            <input
              type="url"
              value={data.socialLinks.behance || ''}
              onChange={(e) =>
                updateField('socialLinks', { ...data.socialLinks, behance: e.target.value })
              }
              placeholder="https://behance.net/..."
              className={INPUT_CLS}
            />
          </label>
        </div>
      )}

      {/* TAB: Services */}
      {activeTab === 'services' && (
        <div className="space-y-3">
          {data.services.map((srv, idx) => (
            <div
              key={srv.id}
              className="p-3.5 rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0057B8] font-mono">
                  Service 0{idx + 1}
                </span>
                {data.services.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'services',
                        data.services.filter((s) => s.id !== srv.id)
                      )
                    }
                    className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Retirer</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={srv.title}
                  onChange={(e) =>
                    updateField(
                      'services',
                      data.services.map((s) =>
                        s.id === srv.id ? { ...s, title: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Titre du service"
                  className={`sm:col-span-2 ${INPUT_CLS}`}
                />
                <select
                  value={srv.icon}
                  onChange={(e) =>
                    updateField(
                      'services',
                      data.services.map((s) =>
                        s.id === srv.id
                          ? { ...s, icon: e.target.value as PortfolioServiceItem['icon'] }
                          : s
                      )
                    )
                  }
                  className={INPUT_CLS}
                >
                  {SERVICE_ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                value={srv.description}
                onChange={(e) =>
                  updateField(
                    'services',
                    data.services.map((s) =>
                      s.id === srv.id ? { ...s, description: e.target.value } : s
                    )
                  )
                }
                placeholder="Description courte du service"
                className={TEXTAREA_CLS}
              />
              <input
                type="text"
                value={srv.tags.join(', ')}
                onChange={(e) =>
                  updateField(
                    'services',
                    data.services.map((s) =>
                      s.id === srv.id
                        ? {
                            ...s,
                            tags: e.target.value
                              .split(',')
                              .map((t) => t.trim())
                              .filter(Boolean),
                          }
                        : s
                    )
                  )
                }
                placeholder="Mots-clés séparés par des virgules (ex: Figma, Prototype, Responsive)"
                className={INPUT_CLS}
              />
            </div>
          ))}
          {data.services.length < 6 && (
            <button
              type="button"
              onClick={() =>
                updateField('services', [
                  ...data.services,
                  {
                    id: makePortfolioId('srv'),
                    title: 'Nouveau service',
                    description: 'Décrivez la valeur apportée à vos clients ou recruteurs.',
                    tags: [],
                    icon: 'sparkles',
                  },
                ])
              }
              className={`h-9 px-3.5 rounded-lg border border-dashed border-[#0057B8]/40 bg-[#F4F8FF] text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
            >
              <Plus size={14} />
              <span>Ajouter un service ({data.services.length}/6)</span>
            </button>
          )}
        </div>
      )}

      {/* TAB: Stats */}
      {activeTab === 'stats' && (
        <div className="space-y-3">
          <div className={embedded ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'}>
            {data.stats.map((st, idx) => (
              <div
                key={st.id}
                className="p-3 rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] flex items-center gap-2.5"
              >
                <input
                  type="text"
                  value={st.value}
                  onChange={(e) =>
                    updateField(
                      'stats',
                      data.stats.map((item) =>
                        item.id === st.id ? { ...item, value: e.target.value } : item
                      )
                    )
                  }
                  placeholder={`Ex: ${idx + 1}0+`}
                  className={`w-24 font-mono font-bold ${INPUT_CLS}`}
                />
                <input
                  type="text"
                  value={st.label}
                  onChange={(e) =>
                    updateField(
                      'stats',
                      data.stats.map((item) =>
                        item.id === st.id ? { ...item, label: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Libellé du chiffre"
                  className={`flex-1 ${INPUT_CLS}`}
                />
                {data.stats.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'stats',
                        data.stats.filter((item) => item.id !== st.id)
                      )
                    }
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                    aria-label="Supprimer le chiffre"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {data.stats.length < 4 && (
            <button
              type="button"
              onClick={() =>
                updateField('stats', [
                  ...data.stats,
                  { id: makePortfolioId('stat'), value: '100%', label: 'Engagement qualité' },
                ])
              }
              className={`h-9 px-3.5 rounded-lg border border-dashed border-[#0057B8]/40 bg-[#F4F8FF] text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
            >
              <Plus size={14} />
              <span>Ajouter un chiffre clé ({data.stats.length}/4)</span>
            </button>
          )}
        </div>
      )}

      {/* TAB: Projects Publisher (max 6 projects, direct image upload) */}
      {activeTab === 'projects' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#0B1F33]">
                  Projets publiés :{' '}
                  <span className="font-mono tabular-nums text-[#0057B8]">
                    {unifiedProjects.length} / {MAX_PORTFOLIO_PROJECTS}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B]">
                  Visible sur tous les modèles de CV en ligne (portfolio et A4). Maximum {MAX_PORTFOLIO_PROJECTS} projets.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(cv.projects || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleResetFromCv('projects')}
                    className={`h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
                    title="Importer les projets depuis votre CV"
                  >
                    <RotateCcw size={12} />
                    <span>Importer du CV</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={unifiedProjects.length >= MAX_PORTFOLIO_PROJECTS}
                  onClick={handleAddProject}
                  className={`h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <Plus size={13} />
                  <span>Ajouter un projet</span>
                </button>
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className="h-full bg-[#0057B8] transition-all"
                style={{ width: `${Math.min(100, (unifiedProjects.length / MAX_PORTFOLIO_PROJECTS) * 100)}%` }}
              />
            </div>
          </div>

          {unifiedProjects.length === 0 ? (
            <button
              type="button"
              onClick={handleAddProject}
              className={`w-full rounded-xl border-2 border-dashed border-[#94B8E0] bg-[#F4F8FF] hover:bg-[#EAF2FE] p-6 text-center space-y-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <FolderKanban size={22} className="mx-auto text-[#0057B8]" />
              <div className="text-xs font-bold text-[#0B1F33]">
                Publiez votre premier projet
              </div>
              <p className="text-[11px] text-[#5B7083]">
                Ajoutez jusqu’à {MAX_PORTFOLIO_PROJECTS} projets avec image de couverture, description, rôle, lien et technologies.
              </p>
            </button>
          ) : (
            <div className="space-y-3">
              {unifiedProjects.map((proj, idx) => {
                const isUploadingImg = projectUploadingId === proj.id;
                const previewImg = safeImageSrc(proj.imageUrl || undefined);
                return (
                  <div
                    key={proj.id}
                    className="p-3.5 rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0057B8] font-mono">
                        Projet 0{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveProject(proj.id, 'up')}
                          className="w-7 h-7 rounded-md border border-[#DCE7F0] bg-white hover:bg-[#F1F5F9] disabled:opacity-35 text-[#334155] flex items-center justify-center cursor-pointer"
                          aria-label="Monter le projet"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === unifiedProjects.length - 1}
                          onClick={() => handleMoveProject(proj.id, 'down')}
                          className="w-7 h-7 rounded-md border border-[#DCE7F0] bg-white hover:bg-[#F1F5F9] disabled:opacity-35 text-[#334155] flex items-center justify-center cursor-pointer"
                          aria-label="Descendre le projet"
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(proj.id)}
                          className="h-7 px-2 rounded-md border border-red-200 bg-white hover:bg-red-50 text-red-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          aria-label={`Supprimer ${proj.title}`}
                        >
                          <Trash2 size={12} />
                          <span className="hidden sm:inline">Retirer</span>
                        </button>
                      </div>
                    </div>

                    {/* Image Upload Row */}
                    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center p-2.5 rounded-lg border border-[#DCE7F0] bg-white">
                      <div className="w-full sm:w-28 aspect-[16/10] rounded-md overflow-hidden border border-[#E2E8F0] bg-[#F1F5F9] flex items-center justify-center shrink-0">
                        {previewImg ? (
                          <img
                            src={previewImg}
                            alt={proj.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImagePlus size={18} className="text-[#94A3B8]" />
                        )}
                      </div>
                      <div className="flex-1 w-full space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            ref={(el) => {
                              projectFileInputRefs.current[proj.id] = el;
                            }}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              void handleProjectImageUpload(proj.id, e.target.files?.[0])
                            }
                          />
                          <button
                            type="button"
                            disabled={isUploadingImg}
                            onClick={() => projectFileInputRefs.current[proj.id]?.click()}
                            className={`h-7 px-2.5 rounded-md bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            {isUploadingImg ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Upload size={12} />
                            )}
                            <span>{previewImg ? 'Changer l’image' : 'Importer une image'}</span>
                          </button>
                          {(previewImg || proj.imageId) && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateProject(proj.id, { imageUrl: null, imageId: '' })
                              }
                              className="h-7 px-2 rounded-md border border-[#DCE7F0] bg-white hover:bg-red-50 hover:text-red-600 text-[#64748B] text-[11px] font-semibold cursor-pointer"
                            >
                              Retirer
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          <input
                            type="url"
                            value={
                              proj.imageUrl && !proj.imageUrl.startsWith('data:')
                                ? proj.imageUrl
                                : ''
                            }
                            onChange={(e) =>
                              handleUpdateProject(proj.id, {
                                imageUrl: e.target.value.trim() || null,
                                imageId: '',
                              })
                            }
                            placeholder="Ou collez une URL d’image (https://...)"
                            className={`w-full h-7 px-2 rounded border border-[#DCE7F0] bg-[#FAFCFF] text-[11px] text-[#0B1F33] ${FOCUS_RING}`}
                          />
                          {data.galleryImages.length > 0 && (
                            <select
                              value={proj.imageId || ''}
                              onChange={(e) => {
                                const imgId = e.target.value;
                                const found = data.galleryImages.find((g) => g.id === imgId);
                                handleUpdateProject(proj.id, {
                                  imageId: imgId,
                                  imageUrl: found ? found.url : proj.imageUrl,
                                });
                              }}
                              className={`w-full h-7 px-2 rounded border border-[#DCE7F0] bg-[#FAFCFF] text-[11px] text-[#0B1F33] ${FOCUS_RING}`}
                            >
                              <option value="">Ou choisir dans la galerie…</option>
                              {data.galleryImages.map((img) => (
                                <option key={img.id} value={img.id}>
                                  {img.label}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) =>
                          handleUpdateProject(proj.id, { title: e.target.value })
                        }
                        placeholder="Titre du projet"
                        className={`font-semibold ${INPUT_CLS}`}
                      />
                      <input
                        type="text"
                        value={proj.category || ''}
                        onChange={(e) =>
                          handleUpdateProject(proj.id, { category: e.target.value })
                        }
                        placeholder="Catégorie (ex: UI/UX, SaaS, Mobile)"
                        className={INPUT_CLS}
                      />
                      <input
                        type="text"
                        value={proj.role || ''}
                        onChange={(e) =>
                          handleUpdateProject(proj.id, { role: e.target.value })
                        }
                        placeholder="Rôle (ex: Lead Developer)"
                        className={INPUT_CLS}
                      />
                      <input
                        type="text"
                        value={proj.period || ''}
                        onChange={(e) =>
                          handleUpdateProject(proj.id, { period: e.target.value })
                        }
                        placeholder="Année / Période (ex: 2026)"
                        className={INPUT_CLS}
                      />
                    </div>

                    <textarea
                      rows={3}
                      value={proj.description}
                      onChange={(e) =>
                        handleUpdateProject(proj.id, { description: e.target.value })
                      }
                      placeholder="Décrivez l’objectif, ce que vous avez réalisé et l’impact obtenu…"
                      className={TEXTAREA_CLS}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="url"
                        value={proj.linkUrl || ''}
                        onChange={(e) =>
                          handleUpdateProject(proj.id, { linkUrl: e.target.value })
                        }
                        placeholder="Lien démo / GitHub / Behance (https://...)"
                        className={INPUT_CLS}
                      />
                      <input
                        type="text"
                        value={(proj.tags || []).join(', ')}
                        onChange={(e) =>
                          handleUpdateProject(proj.id, {
                            tags: e.target.value
                              .split(',')
                              .map((t) => t.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="Technologies (ex: React, Figma, Node)"
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                );
              })}

              {unifiedProjects.length < MAX_PORTFOLIO_PROJECTS && (
                <button
                  type="button"
                  onClick={handleAddProject}
                  className={`w-full h-9 rounded-lg border border-dashed border-[#0057B8]/40 bg-[#F4F8FF] hover:bg-[#EAF2FE] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <Plus size={14} />
                  <span>
                    Ajouter un projet ({unifiedProjects.length}/{MAX_PORTFOLIO_PROJECTS})
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB: Experts & Testimonials */}
      {activeTab === 'social-proof' && (
        <div className={embedded ? 'grid grid-cols-1 gap-5' : 'grid grid-cols-1 lg:grid-cols-2 gap-5'}>
          {/* Experts */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#0B1F33]">
                Équipe / Collaborateurs ({data.experts.length}/6)
              </h3>
              {data.experts.length < 6 && (
                <button
                  type="button"
                  onClick={() =>
                    updateField('experts', [
                      ...data.experts,
                      {
                        id: makePortfolioId('exp'),
                        name: '',
                        role: '',
                        bio: '',
                      } as PortfolioExpertItem,
                    ])
                  }
                  className="text-xs font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} /> Ajouter
                </button>
              )}
            </div>
            {data.experts.map((exp) => (
              <div
                key={exp.id}
                className="p-3 rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={exp.name}
                    onChange={(e) =>
                      updateField(
                        'experts',
                        data.experts.map((x) =>
                          x.id === exp.id ? { ...x, name: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Nom complet"
                    className={`flex-1 ${INPUT_CLS}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'experts',
                        data.experts.filter((x) => x.id !== exp.id)
                      )
                    }
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                    aria-label="Retirer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) =>
                      updateField(
                        'experts',
                        data.experts.map((x) =>
                          x.id === exp.id ? { ...x, role: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Rôle / Poste"
                    className={INPUT_CLS}
                  />
                  <select
                    value={exp.imageId || ''}
                    onChange={(e) =>
                      updateField(
                        'experts',
                        data.experts.map((x) =>
                          x.id === exp.id ? { ...x, imageId: e.target.value } : x
                        )
                      )
                    }
                    className={INPUT_CLS}
                  >
                    <option value="">Avatar (initiales)</option>
                    {data.galleryImages.map((img) => (
                      <option key={img.id} value={img.id}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={exp.bio}
                  onChange={(e) =>
                    updateField(
                      'experts',
                      data.experts.map((x) =>
                        x.id === exp.id ? { ...x, bio: e.target.value } : x
                      )
                    )
                  }
                  placeholder="Courte présentation"
                  className={TEXTAREA_CLS}
                />
              </div>
            ))}
            {data.experts.length === 0 && (
              <p className="text-[11px] text-[#64748B] bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
                Optionnel : si vide, le modèle « Agence Noire & Jaune » affiche automatiquement vos expériences CV.
              </p>
            )}
          </div>

          {/* Testimonials */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#0B1F33]">
                Témoignages clients ({data.testimonials.length}/6)
              </h3>
              {data.testimonials.length < 6 && (
                <button
                  type="button"
                  onClick={() =>
                    updateField('testimonials', [
                      ...data.testimonials,
                      {
                        id: makePortfolioId('tst'),
                        author: '',
                        role: '',
                        company: '',
                        quote: '',
                        rating: 5,
                      } as PortfolioTestimonialItem,
                    ])
                  }
                  className="text-xs font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} /> Ajouter
                </button>
              )}
            </div>
            {data.testimonials.map((tst) => (
              <div
                key={tst.id}
                className="p-3 rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={tst.author}
                    onChange={(e) =>
                      updateField(
                        'testimonials',
                        data.testimonials.map((x) =>
                          x.id === tst.id ? { ...x, author: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Nom de la personne"
                    className={`flex-1 ${INPUT_CLS}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'testimonials',
                        data.testimonials.filter((x) => x.id !== tst.id)
                      )
                    }
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                    aria-label="Retirer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={tst.role}
                    onChange={(e) =>
                      updateField(
                        'testimonials',
                        data.testimonials.map((x) =>
                          x.id === tst.id ? { ...x, role: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Poste"
                    className={INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={tst.company}
                    onChange={(e) =>
                      updateField(
                        'testimonials',
                        data.testimonials.map((x) =>
                          x.id === tst.id ? { ...x, company: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Entreprise"
                    className={INPUT_CLS}
                  />
                </div>
                <textarea
                  rows={2}
                  value={tst.quote}
                  onChange={(e) =>
                    updateField(
                      'testimonials',
                      data.testimonials.map((x) =>
                        x.id === tst.id ? { ...x, quote: e.target.value } : x
                      )
                    )
                  }
                  placeholder="Texte du témoignage"
                  className={TEXTAREA_CLS}
                />
              </div>
            ))}
            {data.testimonials.length === 0 && (
              <p className="text-[11px] text-[#64748B] bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
                Optionnel : ajoutez des avis réels de clients, managers ou collègues.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
