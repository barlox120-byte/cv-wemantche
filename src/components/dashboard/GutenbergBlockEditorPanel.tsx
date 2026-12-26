import React, { useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  FolderKanban,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Lock,
  Mail,
  Upload,
  User,
  Wrench,
} from 'lucide-react';
import {
  CVDocument,
  PortfolioData,
  PortfolioGalleryImage,
  PortfolioThemeId,
} from '../../types/wemantche';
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
}

const INPUT_CLASS =
  'w-full rounded-lg border border-[#DCE7F0] bg-white px-2.5 py-2 text-xs text-[#0B1F33] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0057B8]/30 focus:border-[#0057B8] transition-colors';

const LABEL_CLASS =
  'block text-[10.5px] font-semibold uppercase tracking-wide text-[#5B7083] mb-1';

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

export function GutenbergBlockEditorPanel({
  cv,
  themeId,
  data,
  onPortfolioChange,
  onCvChange,
  onUploadImage,
  onNotify,
}: GutenbergBlockEditorPanelProps) {
  const [openPatternId, setOpenPatternId] = useState<GutenbergPatternId>('hero');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showCodePreview, setShowCodePreview] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const heroFileRef = useRef<HTMLInputElement | null>(null);
  const aboutFileRef = useRef<HTMLInputElement | null>(null);
  const projectFileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const patterns = useMemo(
    () => buildLockedPortfolioPatterns(cv, data),
    [cv, data]
  );

  const themeJson = useMemo(
    () => buildThemeJsonForPortfolioTheme(themeId, data.style?.accentColor),
    [themeId, data.style?.accentColor]
  );

  const fullMarkup = useMemo(
    () => serializePortfolioToGutenbergHtml(cv, data),
    [cv, data]
  );

  const activePattern = patterns.find((p) => p.id === openPatternId) || patterns[0];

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

  const heroImageUrl = findImageUrlBySlot(data, 'hero') || cv.personal.photoDataUrl || '';
  const aboutImageUrl = findImageUrlBySlot(data, 'about') || '';

  return (
    <div className="space-y-3">
      {/* Header & strict contentOnly lock indicator */}
      <div className="rounded-xl border border-[#DCE7F0] bg-[#F4F8FC] p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <h2 className="text-xs font-bold text-[#0B1F33]">
              Éditeur de blocs Gutenberg (FSE)
            </h2>
            <p className="text-[11px] text-[#5B7083] leading-relaxed">
              6 motifs verrouillés synchronisés avec votre portfolio, Studio AI et MCP.
            </p>
          </div>
          <span
            title="templateLock: contentOnly · move & remove désactivés"
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-[#DCE7F0] text-[10px] font-semibold text-[#0B1F33]"
          >
            <Lock size={11} className="text-[#0057B8]" />
            <span>Verrouillé</span>
          </span>
        </div>

        <div className="text-[10.5px] text-[#063B73] bg-[#EAF2F8] rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
          <Lock size={11} className="shrink-0 text-[#0057B8]" />
          <span>Mise en page protégée : seuls le texte et les images sont modifiables.</span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() =>
              void handleCopy(
                'full',
                fullMarkup,
                'HTML Gutenberg complet copié dans le presse-papiers.'
              )
            }
            className="h-8 px-2.5 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedKey === 'full' ? <Check size={12} /> : <Copy size={12} />}
            <span>{copiedKey === 'full' ? 'Copié' : 'Copier HTML WP'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadThemeJson}
            className="h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#EAF2F8] text-[#0B1F33] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download size={12} className="text-[#0057B8]" />
            <span>theme.json</span>
          </button>
        </div>
      </div>

      {/* 6 Locked Portfolio/CV Patterns */}
      <div className="space-y-2">
        {patterns.map((pattern) => {
          const Icon = PATTERN_ICONS[pattern.id];
          const isOpen = openPatternId === pattern.id;
          const locked = isContentOnlyLocked(pattern);
          const patternHtml = isOpen ? serializePatternToGutenbergHtml(pattern) : '';

          return (
            <section
              key={pattern.id}
              className={`rounded-xl border transition-colors ${
                isOpen
                  ? 'border-[#0057B8]/50 bg-white'
                  : 'border-[#DCE7F0] bg-white hover:border-[#94B8E0]'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenPatternId(pattern.id)}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isOpen
                        ? 'bg-[#EAF2F8] text-[#0057B8]'
                        : 'bg-[#F4F8FC] text-[#5B7083]'
                    }`}
                  >
                    <Icon size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-[#0B1F33] truncate">
                      {pattern.title}
                    </span>
                    <span className="block text-[10.5px] text-[#64748B] truncate">
                      {locked ? 'Texte & images uniquement' : pattern.slug}
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <Lock size={11} className="text-[#94A3B8]" />
                  {isOpen ? (
                    <ChevronDown size={14} className="text-[#0057B8]" />
                  ) : (
                    <ChevronRight size={14} className="text-[#64748B]" />
                  )}
                </span>
              </button>

              {isOpen && (
                <div className="px-3 pb-3 pt-2 border-t border-[#E6EEF5] space-y-3">
                  {/* Pattern 1: En-tête (Héro) */}
                  {pattern.id === 'hero' && (
                    <>
                      <div>
                        <label className={LABEL_CLASS}>Badge / disponibilité</label>
                        <input
                          type="text"
                          value={data.availabilityText || ''}
                          onChange={(e) =>
                            onPortfolioChange({
                              ...data,
                              availabilityText: e.target.value,
                            })
                          }
                          placeholder="Disponible pour nouvelles opportunités"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Titre principal (H1)</label>
                        <input
                          type="text"
                          value={data.headline || ''}
                          onChange={(e) =>
                            onPortfolioChange({ ...data, headline: e.target.value })
                          }
                          placeholder={cv.personal.fullName || 'Votre Nom & Titre'}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Accroche</label>
                        <textarea
                          rows={3}
                          value={data.subheadline || ''}
                          onChange={(e) =>
                            onPortfolioChange({ ...data, subheadline: e.target.value })
                          }
                          placeholder="Présentez votre valeur ajoutée en 1 à 2 phrases."
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className={LABEL_CLASS}>Bouton principal</label>
                          <input
                            type="text"
                            value={data.ctaPrimaryLabel || ''}
                            onChange={(e) =>
                              onPortfolioChange({
                                ...data,
                                ctaPrimaryLabel: e.target.value,
                              })
                            }
                            placeholder="Voir mes projets"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Bouton secondaire</label>
                          <input
                            type="text"
                            value={data.ctaSecondaryLabel || ''}
                            onChange={(e) =>
                              onPortfolioChange({
                                ...data,
                                ctaSecondaryLabel: e.target.value,
                              })
                            }
                            placeholder="Me contacter"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#DCE7F0] bg-[#F8FAFC] p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#0B1F33] inline-flex items-center gap-1.5">
                            <ImageIcon size={12} className="text-[#0057B8]" />
                            Portrait d’en-tête
                          </span>
                          <button
                            type="button"
                            disabled={uploadingKey === 'hero'}
                            onClick={() => heroFileRef.current?.click()}
                            className="h-7 px-2.5 rounded-md bg-white border border-[#DCE7F0] hover:bg-[#EAF2F8] text-[10.5px] font-semibold text-[#0B1F33] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            {uploadingKey === 'hero' ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : (
                              <Upload size={11} className="text-[#0057B8]" />
                            )}
                            <span>Remplacer</span>
                          </button>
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
                        </div>
                        {heroImageUrl && (
                          <img
                            src={heroImageUrl}
                            alt="Aperçu du portrait"
                            className="w-full h-24 object-cover rounded-md border border-[#DCE7F0]"
                          />
                        )}
                      </div>
                    </>
                  )}

                  {/* Pattern 2: À propos */}
                  {pattern.id === 'about' && (
                    <>
                      <div>
                        <label className={LABEL_CLASS}>Nom affiché</label>
                        <input
                          type="text"
                          value={cv.personal.fullName || ''}
                          onChange={(e) =>
                            onCvChange((prev) => ({
                              ...prev,
                              personal: { ...prev.personal, fullName: e.target.value },
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Biographie / Résumé</label>
                        <textarea
                          rows={4}
                          value={cv.personal.summary || ''}
                          onChange={(e) =>
                            onCvChange((prev) => ({
                              ...prev,
                              personal: { ...prev.personal, summary: e.target.value },
                            }))
                          }
                          placeholder="Décrivez votre parcours, votre méthode et ce que vous apportez."
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Citation courte</label>
                        <textarea
                          rows={2}
                          value={data.quoteText || ''}
                          onChange={(e) =>
                            onPortfolioChange({ ...data, quoteText: e.target.value })
                          }
                          placeholder="Une phrase qui résume votre approche."
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="rounded-lg border border-[#DCE7F0] bg-[#F8FAFC] p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#0B1F33] inline-flex items-center gap-1.5">
                            <ImageIcon size={12} className="text-[#0057B8]" />
                            Photo « À propos »
                          </span>
                          <button
                            type="button"
                            disabled={uploadingKey === 'about'}
                            onClick={() => aboutFileRef.current?.click()}
                            className="h-7 px-2.5 rounded-md bg-white border border-[#DCE7F0] hover:bg-[#EAF2F8] text-[10.5px] font-semibold text-[#0B1F33] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            {uploadingKey === 'about' ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : (
                              <Upload size={11} className="text-[#0057B8]" />
                            )}
                            <span>Remplacer</span>
                          </button>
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
                        </div>
                        {aboutImageUrl && (
                          <img
                            src={aboutImageUrl}
                            alt="Aperçu À propos"
                            className="w-full h-24 object-cover rounded-md border border-[#DCE7F0]"
                          />
                        )}
                      </div>
                    </>
                  )}

                  {/* Pattern 3: Compétences */}
                  {pattern.id === 'skills' && (
                    <div className="space-y-2">
                      {(cv.skills || []).length === 0 ? (
                        <p className="text-[11px] text-[#64748B]">
                          Aucune compétence enregistrée dans ce CV. Ajoutez-en depuis le Studio CV.
                        </p>
                      ) : (
                        cv.skills.map((skill) => (
                          <div key={skill.id}>
                            <label className={LABEL_CLASS}>Compétence</label>
                            <input
                              type="text"
                              value={skill.name}
                              onChange={(e) =>
                                onCvChange((prev) => ({
                                  ...prev,
                                  skills: prev.skills.map((s) =>
                                    s.id === skill.id ? { ...s, name: e.target.value } : s
                                  ),
                                }))
                              }
                              className={INPUT_CLASS}
                            />
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Pattern 4: Expériences */}
                  {pattern.id === 'experiences' && (
                    <div className="space-y-3">
                      {(cv.experiences || []).length === 0 ? (
                        <p className="text-[11px] text-[#64748B]">
                          Aucune expérience enregistrée dans ce CV.
                        </p>
                      ) : (
                        cv.experiences.map((exp, idx) => (
                          <div
                            key={exp.id}
                            className="rounded-lg border border-[#DCE7F0] bg-[#F8FAFC] p-2.5 space-y-2"
                          >
                            <div className="text-[10.5px] font-bold text-[#0B1F33]">
                              Expérience {idx + 1}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className={LABEL_CLASS}>Poste</label>
                                <input
                                  type="text"
                                  value={exp.role}
                                  onChange={(e) =>
                                    onCvChange((prev) => ({
                                      ...prev,
                                      experiences: prev.experiences.map((item) =>
                                        item.id === exp.id
                                          ? { ...item, role: e.target.value }
                                          : item
                                      ),
                                    }))
                                  }
                                  className={INPUT_CLASS}
                                />
                              </div>
                              <div>
                                <label className={LABEL_CLASS}>Entreprise</label>
                                <input
                                  type="text"
                                  value={exp.company}
                                  onChange={(e) =>
                                    onCvChange((prev) => ({
                                      ...prev,
                                      experiences: prev.experiences.map((item) =>
                                        item.id === exp.id
                                          ? { ...item, company: e.target.value }
                                          : item
                                      ),
                                    }))
                                  }
                                  className={INPUT_CLASS}
                                />
                              </div>
                            </div>
                            <div>
                              <label className={LABEL_CLASS}>Période</label>
                              <input
                                type="text"
                                value={exp.period}
                                onChange={(e) =>
                                  onCvChange((prev) => ({
                                    ...prev,
                                    experiences: prev.experiences.map((item) =>
                                      item.id === exp.id
                                        ? { ...item, period: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                className={INPUT_CLASS}
                              />
                            </div>
                            <div>
                              <label className={LABEL_CLASS}>Description</label>
                              <textarea
                                rows={2}
                                value={exp.description}
                                onChange={(e) =>
                                  onCvChange((prev) => ({
                                    ...prev,
                                    experiences: prev.experiences.map((item) =>
                                      item.id === exp.id
                                        ? { ...item, description: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                className={INPUT_CLASS}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Pattern 5: Projets */}
                  {pattern.id === 'projects' && (
                    <div className="space-y-3">
                      {(cv.projects || []).length === 0 ? (
                        <p className="text-[11px] text-[#64748B]">
                          Aucun projet enregistré dans ce CV.
                        </p>
                      ) : (
                        cv.projects.slice(0, 6).map((project, idx) => {
                          const meta = data.projectMeta?.[project.id];
                          const titleVal = meta?.title ?? project.title;
                          const descVal = meta?.description ?? project.description;
                          const catVal = meta?.category ?? project.role ?? '';
                          const imgUrl = meta?.imageUrl || '';

                          return (
                            <div
                              key={project.id}
                              className="rounded-lg border border-[#DCE7F0] bg-[#F8FAFC] p-2.5 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10.5px] font-bold text-[#0B1F33]">
                                  Projet {idx + 1}
                                </span>
                                <button
                                  type="button"
                                  disabled={uploadingKey === `proj-${project.id}`}
                                  onClick={() => projectFileRefs.current[project.id]?.click()}
                                  className="h-6 px-2 rounded-md bg-white border border-[#DCE7F0] hover:bg-[#EAF2F8] text-[10px] font-semibold text-[#0B1F33] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  {uploadingKey === `proj-${project.id}` ? (
                                    <Loader2 size={10} className="animate-spin" />
                                  ) : (
                                    <Upload size={10} className="text-[#0057B8]" />
                                  )}
                                  <span>Image</span>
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
                                    if (file) {
                                      void handleUploadProjectImage(project.id, file);
                                    }
                                  }}
                                />
                              </div>
                              {imgUrl && (
                                <img
                                  src={imgUrl}
                                  alt={`Aperçu ${titleVal}`}
                                  className="w-full h-20 object-cover rounded-md border border-[#DCE7F0]"
                                />
                              )}
                              <div>
                                <label className={LABEL_CLASS}>Titre</label>
                                <input
                                  type="text"
                                  value={titleVal}
                                  onChange={(e) => {
                                    const val = e.target.value;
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
                                  className={INPUT_CLASS}
                                />
                              </div>
                              <div>
                                <label className={LABEL_CLASS}>Catégorie</label>
                                <input
                                  type="text"
                                  value={catVal}
                                  onChange={(e) =>
                                    onPortfolioChange({
                                      ...data,
                                      projectMeta: {
                                        ...data.projectMeta,
                                        [project.id]: {
                                          ...(meta || { projectId: project.id, category: '' }),
                                          category: e.target.value,
                                        },
                                      },
                                    })
                                  }
                                  className={INPUT_CLASS}
                                />
                              </div>
                              <div>
                                <label className={LABEL_CLASS}>Description</label>
                                <textarea
                                  rows={2}
                                  value={descVal}
                                  onChange={(e) => {
                                    const val = e.target.value;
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
                                        p.id === project.id
                                          ? { ...p, description: val }
                                          : p
                                      ),
                                    }));
                                  }}
                                  className={INPUT_CLASS}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* Pattern 6: Contact */}
                  {pattern.id === 'contact' && (
                    <>
                      <div>
                        <label className={LABEL_CLASS}>E-mail</label>
                        <input
                          type="email"
                          value={cv.personal.email || ''}
                          onChange={(e) =>
                            onCvChange((prev) => ({
                              ...prev,
                              personal: { ...prev.personal, email: e.target.value },
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className={LABEL_CLASS}>Téléphone</label>
                          <input
                            type="text"
                            value={cv.personal.phone || ''}
                            onChange={(e) =>
                              onCvChange((prev) => ({
                                ...prev,
                                personal: { ...prev.personal, phone: e.target.value },
                              }))
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Ville</label>
                          <input
                            type="text"
                            value={cv.personal.location || ''}
                            onChange={(e) =>
                              onCvChange((prev) => ({
                                ...prev,
                                personal: { ...prev.personal, location: e.target.value },
                              }))
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Pattern-level Gutenberg copy action */}
                  <div className="pt-2 border-t border-[#E6EEF5] flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-[#64748B] truncate">
                      {pattern.slug}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          pattern.id,
                          patternHtml,
                          `Motif « ${pattern.shortLabel} » copié au format Gutenberg.`
                        )
                      }
                      className="h-7 px-2.5 rounded-md border border-[#DCE7F0] bg-[#F4F8FC] hover:bg-[#EAF2F8] text-[#0057B8] text-[10.5px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedKey === pattern.id ? (
                        <Check size={11} />
                      ) : (
                        <Copy size={11} />
                      )}
                      <span>
                        {copiedKey === pattern.id ? 'Copié' : 'Copier ce motif'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Collapsible Gutenberg Markup & theme.json preview */}
      <div className="rounded-xl border border-[#DCE7F0] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCodePreview((prev) => !prev)}
          className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-[#0B1F33] hover:bg-[#F8FAFC] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Code2 size={13} className="text-[#0057B8]" />
            <span>Aperçu du balisage Gutenberg ({activePattern.shortLabel})</span>
          </span>
          {showCodePreview ? (
            <ChevronDown size={13} className="text-[#64748B]" />
          ) : (
            <ChevronRight size={13} className="text-[#64748B]" />
          )}
        </button>
        {showCodePreview && (
          <pre className="p-3 bg-[#0B1F33] text-[#E2E8F0] text-[10px] leading-relaxed font-mono overflow-x-auto max-h-56">
            {serializePatternToGutenbergHtml(activePattern)}
          </pre>
        )}
      </div>
    </div>
  );
}
