import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  FileEdit,
  FileText,
  FileUp,
  LayoutGrid,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { getLetterLayoutConfig } from '../../data/letterheads';
import { CVDocument, CoverLetterDocument } from '../../types/wemantche';
import { computeLetterMetrics } from '../../utils/coverLetterHelpers';
import { paginateCoverLetter } from '../../utils/coverLetterPagination';
import { computeCvCompleteness, safeLen } from '../../utils/cvCompleteness';
import { CVRenderer } from '../renderers/CVRenderer';
import { CoverLetterRenderer } from '../renderers/CoverLetterRenderer';
import { CreateCvTemplateModal } from '../modals/CreateCvTemplateModal';
import {
  MAX_DISTINCT_TEMPLATES,
  MAX_DOWNLOADS_PER_TEMPLATE,
  MAX_TOTAL_CV_DOWNLOADS,
  getDistinctTemplatesUsed,
  getTotalDownloadsRemaining,
} from '../../utils/cvDownloadQuotas';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

const A4_PREVIEW_W = 794;

/**
 * Scales a real A4 sheet renderer down cleanly to fill its aspect-[210/297] card frame.
 */
function ScaledA4Thumbnail({ children }: { children: React.ReactNode }) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.28);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / A4_PREVIEW_W);
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={frameRef}
      className="relative w-full aspect-[210/297] overflow-hidden bg-white select-none pointer-events-none"
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: `${A4_PREVIEW_W}px`,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function CvDocumentCard({
  doc,
  isActive,
  canDelete,
  canDuplicate,
  onOpen,
  onDuplicate,
  onDelete,
  onOpenLetter,
}: {
  doc: CVDocument;
  isActive: boolean;
  canDelete: boolean;
  canDuplicate: boolean;
  onOpen: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onOpenLetter: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const tpl = CV_TEMPLATES.find((t) => t.id === doc.templateId) || DEFAULT_CV_TEMPLATE;
  const pct = computeCvCompleteness(doc);
  const accent = doc.accentOverride || tpl.color.hex;
  const dateLabel = formatShortDate(doc.updatedAt);

  return (
    <article
      className={`group bg-white rounded-xl border overflow-hidden flex flex-col transition-all duration-150 ${
        isActive
          ? 'border-[#0B56A4]/70 shadow-sm shadow-[#0B56A4]/10'
          : 'border-[#E1EAF8] hover:border-[#0B56A4]/50 hover:shadow-md hover:shadow-[#050A38]/6'
      }`}
    >
      {/* Clickable Live A4 Thumbnail */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ouvrir le CV ${doc.docTitle || doc.personal?.fullName || 'Sans titre'}`}
        className={`relative block w-full bg-[#F4F8FF] border-b border-[#E1EAF8] cursor-pointer text-left overflow-hidden ${FOCUS_RING}`}
      >
        <div className="p-3 pb-0">
          <div className="rounded-t-md overflow-hidden shadow-sm border border-[#DCE7F0]/80 border-b-0 transition-transform duration-200 group-hover:-translate-y-0.5">
            <ScaledA4Thumbnail>
              <CVRenderer doc={doc} maxPages={1} />
            </ScaledA4Thumbnail>
          </div>
        </div>
        <div className="absolute inset-0 bg-[#050A38]/0 group-hover:bg-[#050A38]/12 transition-colors flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3.5 py-2 rounded-lg bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md">
            <FileEdit size={13} />
            <span>Ouvrir dans l&apos;éditeur</span>
          </span>
        </div>
      </button>

      {/* Clean Footer */}
      <div className="p-3.5 flex flex-col gap-2.5 flex-1 justify-between">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onOpen}
            className="w-full text-left cursor-pointer"
          >
            <h3 className="text-[13.5px] font-bold text-[#050A38] truncate group-hover:text-[#0B56A4] transition-colors">
              {doc.docTitle || doc.personal?.fullName || 'CV sans titre'}
            </h3>
          </button>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#64748B] min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <span className="truncate font-medium text-[#334155]">{tpl.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums shrink-0">{pct}%</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums shrink-0">{safeLen(doc.experiences)} exp.</span>
          </div>
          {dateLabel && (
            <div className="mt-0.5 text-[10.5px] text-[#94A3B8] font-mono tabular-nums">
              Modifié le {dateLabel}
            </div>
          )}
        </div>

        <div className="pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenLetter}
            title="Ouvrir ou créer une lettre associée à ce CV"
            className={`h-7 px-2.5 rounded-md bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#0B56A4] text-[11px] font-semibold inline-flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <span>Lettre</span>
          </button>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canDuplicate}
              onClick={onDuplicate}
              title={
                canDuplicate
                  ? 'Dupliquer ce CV'
                  : `Limite atteinte pour ce modèle (${MAX_DOWNLOADS_PER_TEMPLATE}/${MAX_DOWNLOADS_PER_TEMPLATE})`
              }
              aria-label="Dupliquer ce CV"
              className={`w-7 h-7 rounded-md text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[#64748B] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Copy size={13} />
            </button>
            {canDelete &&
              (confirmDelete ? (
                <div className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete();
                      setConfirmDelete(false);
                    }}
                    className={`h-7 px-2 text-[10.5px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer ${FOCUS_RING}`}
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className={`h-7 px-2 text-[10.5px] font-semibold text-[#64748B] hover:bg-[#F4F8FF] rounded-md cursor-pointer ${FOCUS_RING}`}
                  >
                    Non
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  title="Supprimer ce CV"
                  aria-label="Supprimer ce CV"
                  className={`w-7 h-7 rounded-md text-[#64748B] hover:text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <Trash2 size={13} />
                </button>
              ))}
          </div>
        </div>
      </div>
    </article>
  );
}

function LetterDocumentCard({
  letter,
  isActive,
  canDelete,
  onOpen,
  onDuplicate,
  onDelete,
}: {
  letter: CoverLetterDocument;
  isActive: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const layout = getLetterLayoutConfig(letter.layoutStyle);
  const metrics = computeLetterMetrics(letter);
  const pageCount = paginateCoverLetter(letter).length;
  const accent = letter.accentOverride || layout.defaultPrimary;
  const dateLabel = formatShortDate(letter.updatedAt);

  return (
    <article
      className={`group bg-white rounded-xl border overflow-hidden flex flex-col transition-all duration-150 ${
        isActive
          ? 'border-[#0B56A4]/70 shadow-sm shadow-[#0B56A4]/10'
          : 'border-[#E1EAF8] hover:border-[#0B56A4]/50 hover:shadow-md hover:shadow-[#050A38]/6'
      }`}
    >
      {/* Clickable Live A4 Thumbnail */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ouvrir la lettre ${letter.docTitle || 'Sans titre'}`}
        className={`relative block w-full bg-[#F4F8FF] border-b border-[#E1EAF8] cursor-pointer text-left overflow-hidden ${FOCUS_RING}`}
      >
        <div className="p-3 pb-0">
          <div className="rounded-t-md overflow-hidden shadow-sm border border-[#DCE7F0]/80 border-b-0 transition-transform duration-200 group-hover:-translate-y-0.5">
            <ScaledA4Thumbnail>
              <CoverLetterRenderer letter={letter} interactive={false} />
            </ScaledA4Thumbnail>
          </div>
        </div>
        <div className="absolute inset-0 bg-[#050A38]/0 group-hover:bg-[#050A38]/12 transition-colors flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3.5 py-2 rounded-lg bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md">
            <FileEdit size={13} />
            <span>Ouvrir dans l&apos;éditeur</span>
          </span>
        </div>
      </button>

      {/* Clean Footer */}
      <div className="p-3.5 flex flex-col gap-2.5 flex-1 justify-between">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onOpen}
            className="w-full text-left cursor-pointer"
          >
            <h3 className="text-[13.5px] font-bold text-[#050A38] truncate group-hover:text-[#0B56A4] transition-colors">
              {letter.docTitle || letter.recipient?.company || 'Lettre sans titre'}
            </h3>
          </button>
          <p className="text-[11px] text-[#64748B] truncate mt-0.5">
            {letter.recipient?.company || 'Destinataire'} · {letter.meta?.objectLine || 'Objet'}
          </p>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#64748B] min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <span className="truncate font-medium text-[#334155]">{layout.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums shrink-0">{metrics.wordCount} mots</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums shrink-0">
              {pageCount} {pageCount > 1 ? 'pages' : 'page'}
            </span>
          </div>
          {dateLabel && (
            <div className="mt-0.5 text-[10.5px] text-[#94A3B8] font-mono tabular-nums">
              Modifiée le {dateLabel}
            </div>
          )}
        </div>

        <div className="pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpen}
            className={`h-7 px-2.5 rounded-md bg-[#E7F0FF] hover:bg-[#DCE7F8] text-[#0B56A4] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <FileEdit size={12} />
            <span>Éditer</span>
          </button>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onDuplicate}
              title="Dupliquer cette lettre"
              aria-label="Dupliquer cette lettre"
              className={`w-7 h-7 rounded-md text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Copy size={13} />
            </button>
            {canDelete &&
              (confirmDelete ? (
                <div className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete();
                      setConfirmDelete(false);
                    }}
                    className={`h-7 px-2 text-[10.5px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer ${FOCUS_RING}`}
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className={`h-7 px-2 text-[10.5px] font-semibold text-[#64748B] hover:bg-[#F4F8FF] rounded-md cursor-pointer ${FOCUS_RING}`}
                  >
                    Non
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  title="Supprimer cette lettre"
                  aria-label="Supprimer cette lettre"
                  className={`w-7 h-7 rounded-md text-[#64748B] hover:text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <Trash2 size={13} />
                </button>
              ))}
          </div>
        </div>
      </div>
    </article>
  );
}

export function StudioDocumentsHub({
  mode,
  onOpenEditor,
}: {
  mode: 'cv' | 'letter';
  onOpenEditor?: () => void;
}) {
  const {
    user,
    cvList,
    activeCv,
    selectCv,
    createNewCv,
    duplicateCv,
    deleteCv,
    coverLetters,
    activeLetter,
    selectLetter,
    createNewLetter,
    duplicateLetter,
    deleteLetter,
    openCoverLetterForCv,
    openImportModal,
    setRoute,
    cvDownloadQuotas,
    getTemplateDownloadInfo,
  } = useWemantche();

  const [query, setQuery] = useState('');
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const normalizedQuery = query.trim().toLowerCase();

  const isCv = mode === 'cv';
  const isAdmin = user?.role === 'administrateur';
  const totalDownloadsRemaining = useMemo(
    () => getTotalDownloadsRemaining(cvDownloadQuotas),
    [cvDownloadQuotas]
  );
  const distinctModelsUsed = useMemo(
    () => getDistinctTemplatesUsed(cvDownloadQuotas),
    [cvDownloadQuotas]
  );

  const filteredCvs = useMemo(() => {
    if (!normalizedQuery) return cvList;
    return cvList.filter((doc) => {
      const tplName =
        CV_TEMPLATES.find((t) => t.id === doc.templateId)?.name || DEFAULT_CV_TEMPLATE.name;
      return `${doc.docTitle || ''} ${doc.personal?.fullName || ''} ${doc.personal?.title || ''} ${tplName}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [cvList, normalizedQuery]);

  const filteredLetters = useMemo(() => {
    if (!normalizedQuery) return coverLetters;
    return coverLetters.filter((letter) => {
      const layoutName = getLetterLayoutConfig(letter.layoutStyle).label;
      return `${letter.docTitle || ''} ${letter.recipient?.company || ''} ${letter.meta?.objectLine || ''} ${layoutName}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [coverLetters, normalizedQuery]);

  const totalCount = isCv ? cvList.length : coverLetters.length;
  const visibleCount = isCv ? filteredCvs.length : filteredLetters.length;

  const handleCreate = () => {
    if (isCv) {
      setTemplatePickerOpen(true);
      return;
    }
    createNewLetter({ cvId: activeCv.id });
    onOpenEditor?.();
  };

  return (
    <div className="min-h-[calc(100vh-116px)] lg:min-h-[calc(100vh-104px)] bg-[#F4F8FF] px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              {isCv && (
                <div className="w-9 h-9 rounded-xl bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
                  <FileText size={18} />
                </div>
              )}
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#050A38]">
                  {isCv ? 'Mes CV' : 'Mes lettres de motivation'}
                  <span className="ml-2 text-sm font-mono font-medium text-[#64748B] tabular-nums">
                    ({totalCount})
                  </span>
                </h1>
                <p className="text-xs sm:text-[13px] text-[#64748B]">
                  {isCv
                    ? 'Choisissez un CV existant pour reprendre son édition ou créez-en un nouveau.'
                    : 'Choisissez une lettre existante pour la modifier ou créez-en une nouvelle.'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isCv && (
              <>
                <button
                  type="button"
                  onClick={openImportModal}
                  className={`h-9 px-3 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <FileUp size={14} className="text-[#0B56A4]" />
                  <span>Importer PDF / Word</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoute('templates');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`h-9 px-3 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <LayoutGrid size={14} className="text-[#0B56A4]" />
                  <span>Modèles</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleCreate}
              className={`h-9 px-4 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shadow-xs ${FOCUS_RING}`}
            >
              <Plus size={14} />
              <span>{isCv ? 'Nouveau CV' : 'Nouvelle lettre'}</span>
            </button>
          </div>
        </div>

        {/* Search Strip */}
        {totalCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm min-w-[200px]">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isCv ? 'Rechercher un CV…' : 'Rechercher une lettre…'}
                aria-label={isCv ? 'Rechercher un CV' : 'Rechercher une lettre'}
                className={`w-full h-9 pl-8.5 pr-3 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] placeholder:text-[#94A3B8] focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
            </div>

            <div className="flex items-center gap-3">
              {!isAdmin && (
                <div
                  className="text-[11.5px] font-medium text-[#334155] font-mono tabular-nums whitespace-nowrap"
                  title={`Maximum ${MAX_DOWNLOADS_PER_TEMPLATE} téléchargements par modèle · ${MAX_DISTINCT_TEMPLATES} modèles max. · ${MAX_TOTAL_CV_DOWNLOADS} au total (4 si un seul modèle)`}
                >
                  Modèles :{' '}
                  <span className="font-bold text-[#050A38]">
                    {distinctModelsUsed}/{MAX_DISTINCT_TEMPLATES}
                  </span>{' '}
                  · PDF :{' '}
                  <span
                    className={`font-bold ${
                      totalDownloadsRemaining === 0
                        ? 'text-red-600'
                        : totalDownloadsRemaining <= 4
                          ? 'text-amber-600'
                          : 'text-[#0B56A4]'
                    }`}
                  >
                    {totalDownloadsRemaining}/{MAX_TOTAL_CV_DOWNLOADS}
                  </span>{' '}
                  restants
                </div>
              )}

              {normalizedQuery && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs font-medium text-[#0B56A4] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Effacer ({visibleCount})
                </button>
              )}
            </div>
          </div>
        )}

        {/* Document Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {/* Create New Document Tile */}
          <button
            type="button"
            onClick={handleCreate}
            className={`group rounded-xl border-2 border-dashed border-[#BFD4F2] hover:border-[#0B56A4] bg-white/75 hover:bg-[#E7F0FF]/55 p-6 min-h-[300px] flex flex-col items-center justify-center gap-3 text-center cursor-pointer transition-all ${FOCUS_RING}`}
          >
            <div className="w-12 h-12 rounded-full bg-[#E7F0FF] group-hover:bg-[#0B56A4] text-[#0B56A4] group-hover:text-white flex items-center justify-center transition-colors">
              <Plus size={22} />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#050A38] group-hover:text-[#0B56A4] transition-colors">
                {isCv ? 'Créer un nouveau CV' : 'Créer une nouvelle lettre'}
              </div>
              <p className="text-xs text-[#64748B] max-w-[220px] leading-relaxed">
                {isCv
                  ? 'Choisir un modèle débloqué ou en débloquer un pour démarrer votre CV A4.'
                  : 'Rédiger une nouvelle lettre avec la barre de mise en forme.'}
              </p>
            </div>
          </button>

          {/* Existing CV Cards */}
          {isCv &&
            filteredCvs.map((doc) => {
              const docQuota = getTemplateDownloadInfo(doc.templateId);
              const docModelCount = cvList.filter(
                (item) => item.templateId === doc.templateId
              ).length;
              const canDuplicate =
                isAdmin || (docQuota.ok && docModelCount < MAX_DOWNLOADS_PER_TEMPLATE);
              return (
                <CvDocumentCard
                  key={doc.id}
                  doc={doc}
                  isActive={doc.id === activeCv.id}
                  canDelete={cvList.length > 1}
                  canDuplicate={canDuplicate}
                  onOpen={() => {
                    selectCv(doc.id);
                    onOpenEditor?.();
                  }}
                  onDuplicate={() => duplicateCv(doc.id)}
                  onDelete={() => deleteCv(doc.id)}
                  onOpenLetter={() => openCoverLetterForCv(doc.id)}
                />
              );
            })}

          {/* Existing Cover Letter Cards */}
          {!isCv &&
            filteredLetters.map((letter) => (
              <LetterDocumentCard
                key={letter.id}
                letter={letter}
                isActive={letter.id === activeLetter.id}
                canDelete={coverLetters.length > 1}
                onOpen={() => {
                  selectLetter(letter.id);
                  onOpenEditor?.();
                }}
                onDuplicate={() => duplicateLetter(letter.id)}
                onDelete={() => deleteLetter(letter.id)}
              />
            ))}
        </div>

        {/* Search Empty State */}
        {normalizedQuery && visibleCount === 0 && (
          <div className="bg-white border border-[#E1EAF8] rounded-xl p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[#050A38]">
              {isCv
                ? 'Aucun CV ne correspond à cette recherche.'
                : 'Aucune lettre ne correspond à cette recherche.'}
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className={`h-8 px-3.5 rounded-lg bg-[#E7F0FF] hover:bg-[#DCE7F8] text-[#0B56A4] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
            >
              Afficher tous les documents
            </button>
          </div>
        )}
      </div>

      {isCv && (
        <CreateCvTemplateModal
          open={templatePickerOpen}
          onClose={() => setTemplatePickerOpen(false)}
          onSelectTemplate={(templateId, opts) => {
            createNewCv(templateId, {
              allowLockedPreview: opts?.allowLockedPreview,
              bypassGate: Boolean(opts?.allowLockedPreview),
            });
            onOpenEditor?.();
          }}
        />
      )}
    </div>
  );
}
