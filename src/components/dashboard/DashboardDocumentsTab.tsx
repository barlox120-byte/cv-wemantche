import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileEdit,
  FileUp,
  Heart,
  LayoutGrid,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { getLetterLayoutConfig } from '../../data/letterheads';
import { CVDocument } from '../../types/wemantche';
import { computeLetterMetrics } from '../../utils/coverLetterHelpers';
import { paginateCoverLetter } from '../../utils/coverLetterPagination';
import { computeCvCompleteness as computeCompleteness, safeLen } from '../../utils/cvCompleteness';
import { MAX_DOWNLOADS_PER_TEMPLATE } from '../../utils/cvDownloadQuotas';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

function formatSafeDateFr(raw?: string | null): string {
  if (!raw) return 'Date inconnue';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return 'Date inconnue';
  return parsed.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function DashboardDocumentsTab({
  searchQuery = '',
  onClearGlobalSearch,
}: {
  searchQuery?: string;
  onClearGlobalSearch?: () => void;
}) {
  const {
    user,
    cvList,
    activeCv,
    selectCv,
    openCreateCvPicker,
    duplicateCv,
    deleteCv,
    coverLetters,
    activeLetter,
    selectLetter,
    createNewLetter,
    openCoverLetterForCv,
    duplicateLetter,
    deleteLetter,
    openImportModal,
    favoriteTemplateIds,
    openTemplateInStudio,
    getTemplateDownloadInfo,
    setRoute,
    notify,
  } = useWemantche();
  const isAdmin = user?.role === 'administrateur';

  const [query, setQuery] = useState('');
  const [viewFilter, setViewFilter] = useState<'all' | 'cv' | 'letter'>('all');
  const [confirmDeleteCvId, setConfirmDeleteCvId] = useState<string | null>(null);
  const [confirmDeleteLetterId, setConfirmDeleteLetterId] = useState<string | null>(null);

  const effectiveQuery = (query.trim() || searchQuery.trim()).toLowerCase();

  const filteredCvs = useMemo(() => {
    if (!effectiveQuery) return cvList;
    return cvList.filter((doc) => {
      const tplName =
        CV_TEMPLATES.find((t) => t.id === doc.templateId)?.name || DEFAULT_CV_TEMPLATE.name;
      return `${doc.docTitle || ''} ${doc.personal?.fullName || ''} ${doc.personal?.title || ''} ${tplName}`
        .toLowerCase()
        .includes(effectiveQuery);
    });
  }, [cvList, effectiveQuery]);

  const filteredLetters = useMemo(() => {
    if (!effectiveQuery) return coverLetters;
    return coverLetters.filter((letter) =>
      `${letter.docTitle || ''} ${letter.recipient?.company || ''} ${letter.meta?.objectLine || ''} ${letter.sender?.fullName || ''}`
        .toLowerCase()
        .includes(effectiveQuery)
    );
  }, [coverLetters, effectiveQuery]);

  const favoriteTemplates = useMemo(
    () => CV_TEMPLATES.filter((t) => favoriteTemplateIds.includes(t.id)),
    [favoriteTemplateIds]
  );

  const handleExportOne = (doc: CVDocument) => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(doc.docTitle || doc.personal?.fullName || 'cv')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Fichier JSON téléchargé.', 'success');
  };

  const showCvs = viewFilter === 'all' || viewFilter === 'cv';
  const showLetters = viewFilter === 'all' || viewFilter === 'letter';

  return (
    <div className="space-y-6">
      {/* Clean Single Filter & Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
          <div
            role="tablist"
            aria-label="Filtrer par type de document"
            className="inline-flex items-center gap-1 p-1 bg-white border border-[#E1EAF8] rounded-lg self-start shrink-0"
            onKeyDown={(e) => {
              const order: Array<'all' | 'cv' | 'letter'> = ['all', 'cv', 'letter'];
              const idx = order.indexOf(viewFilter);
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                setViewFilter(order[(idx + 1) % order.length]);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                setViewFilter(order[(idx - 1 + order.length) % order.length]);
              }
            }}
          >
            {(
              [
                { id: 'all', label: `Tout (${cvList.length + coverLetters.length})` },
                { id: 'cv', label: `CV (${cvList.length})` },
                { id: 'letter', label: `Lettres (${coverLetters.length})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={viewFilter === opt.id}
                tabIndex={viewFilter === opt.id ? 0 : -1}
                onClick={() => setViewFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                  viewFilter === opt.id
                    ? 'bg-[#E7F0FF] text-[#0B56A4]'
                    : 'text-[#64748B] hover:text-[#050A38]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer mes documents…"
              aria-label="Filtrer mes CV et lettres"
              className={`w-full h-9 pl-8.5 pr-3 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openImportModal}
            className={`h-9 px-3 bg-white hover:bg-[#F4F8FF] text-[#050A38] border border-[#E1EAF8] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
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
            className={`h-9 px-3 bg-white hover:bg-[#F4F8FF] text-[#050A38] border border-[#E1EAF8] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <LayoutGrid size={14} className="text-[#0B56A4]" />
            <span>Modèles ({CV_TEMPLATES.length})</span>
          </button>

          <button
            type="button"
            onClick={() => createNewLetter({ cvId: activeCv?.id })}
            className={`h-9 px-3 bg-[#E7F0FF] hover:bg-[#E1EAF8] text-[#0B56A4] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Plus size={14} />
            <span>Nouvelle lettre</span>
          </button>
        </div>
      </div>

      {searchQuery.trim() && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-[#E7F0FF]/70 border border-[#BFDBFE] text-xs text-[#0B56A4]">
          <span>
            Recherche globale active : <strong className="font-semibold">« {searchQuery.trim()} »</strong>
          </span>
          {onClearGlobalSearch && (
            <button
              type="button"
              onClick={onClearGlobalSearch}
              className="font-semibold underline hover:text-[#082A73] cursor-pointer"
            >
              Effacer la recherche globale
            </button>
          )}
        </div>
      )}

      {/* Favorite Templates Quiet Row */}
      {favoriteTemplates.length > 0 && showCvs && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B] pr-1">
            <Heart size={13} className="text-red-500 fill-red-500" />
            <span>Favoris :</span>
          </span>
          {favoriteTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => openTemplateInStudio(tpl.id)}
              className={`h-8 px-2.5 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] inline-flex items-center gap-2 text-xs font-medium text-[#050A38] cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: tpl.color.hex }}
              />
              <span>{tpl.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* CV Section */}
      {showCvs && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#050A38]">
              Mes CV A4 ({filteredCvs.length})
            </h2>
            <button
              type="button"
              onClick={openCreateCvPicker}
              className={`text-xs font-semibold text-[#0B56A4] hover:underline inline-flex items-center gap-1 cursor-pointer rounded ${FOCUS_RING}`}
            >
              <Plus size={13} />
              <span>Créer un CV</span>
            </button>
          </div>

          {filteredCvs.length === 0 ? (
            <div className="bg-white p-8 rounded-xl border border-[#E1EAF8] text-center space-y-3">
              <p className="text-sm font-medium text-[#050A38]">
                {cvList.length === 0
                  ? 'Vous n’avez encore aucun CV.'
                  : 'Aucun CV ne correspond à votre recherche.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (cvList.length === 0) {
                    openCreateCvPicker();
                  } else {
                    setQuery('');
                    onClearGlobalSearch?.();
                  }
                }}
                className={`h-9 px-4 text-xs font-semibold text-white bg-[#0B56A4] hover:bg-[#082A73] rounded-lg cursor-pointer ${FOCUS_RING}`}
              >
                {cvList.length === 0 ? 'Créer mon premier CV' : 'Afficher tous mes CV'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCvs.map((doc) => {
                const pct = computeCompleteness(doc);
                const isActive = doc.id === activeCv?.id;
                const tpl =
                  CV_TEMPLATES.find((t) => t.id === doc.templateId) || DEFAULT_CV_TEMPLATE;
                const dotColor = doc.accentOverride || tpl.color.hex;
                const formattedDate = formatSafeDateFr(doc.updatedAt);

                return (
                  <article
                    key={doc.id}
                    className={`bg-white p-5 rounded-xl border flex flex-col justify-between gap-4 transition-colors ${
                      isActive ? 'border-[#0B56A4]' : 'border-[#E1EAF8] hover:border-[#0B56A4]/40'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#050A38] truncate">
                            {doc.docTitle || doc.personal?.fullName || 'Sans titre'}
                            {isActive && (
                              <span className="ml-2 text-[11px] font-semibold text-[#0B56A4]">
                                Actif
                              </span>
                            )}
                          </h3>
                          <p className="text-xs text-[#64748B] truncate mt-0.5">
                            {doc.personal?.fullName || 'Candidat'} · {doc.personal?.title || 'Poste'}
                          </p>
                        </div>
                        <span
                          title={`Modèle ${tpl.name}`}
                          className="w-3 h-3 rounded-full shrink-0 mt-1 border border-black/10"
                          style={{ backgroundColor: dotColor }}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B]">
                          <span className="font-medium text-[#050A38]">{tpl.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{pct}%</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{safeLen(doc.experiences)} exp.</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formattedDate}</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E7F0FF] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0B56A4] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => selectCv(doc.id)}
                          className={`h-9 px-3.5 bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <FileEdit size={13} />
                          <span>Ouvrir</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openCoverLetterForCv(doc.id)}
                          className={`h-9 px-3 bg-[#E7F0FF] hover:bg-[#E1EAF8] text-[#0B56A4] text-xs font-semibold rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <span>Lettre</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={
                            !isAdmin &&
                            (!getTemplateDownloadInfo(doc.templateId).ok ||
                              cvList.filter((item) => item.templateId === doc.templateId).length >=
                                MAX_DOWNLOADS_PER_TEMPLATE)
                          }
                          onClick={() => duplicateCv(doc.id)}
                          title="Dupliquer"
                          aria-label="Dupliquer ce CV"
                          className={`w-9 h-9 text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[#64748B] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportOne(doc)}
                          title="Télécharger JSON"
                          aria-label="Exporter ce CV en JSON"
                          className={`w-9 h-9 text-[#64748B] hover:text-[#0B56A4] hover:bg-[#F4F8FF] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <Download size={14} />
                        </button>
                        {confirmDeleteCvId === doc.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                deleteCv(doc.id);
                                setConfirmDeleteCvId(null);
                              }}
                              className={`h-8 px-2.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer ${FOCUS_RING}`}
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCvId(null)}
                              className={`h-8 px-2 text-[11px] font-semibold text-[#64748B] hover:bg-[#F4F8FF] rounded-lg cursor-pointer ${FOCUS_RING}`}
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCvId(doc.id)}
                            title="Supprimer"
                            aria-label="Supprimer ce CV"
                            className={`w-9 h-9 text-[#64748B] hover:text-red-600 hover:bg-red-50 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Cover Letters Section */}
      {showLetters && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#050A38]">
              Mes lettres de motivation ({filteredLetters.length})
            </h2>
            <button
              type="button"
              onClick={() => createNewLetter({ cvId: activeCv?.id })}
              className={`text-xs font-semibold text-[#0B56A4] hover:underline inline-flex items-center gap-1 cursor-pointer rounded ${FOCUS_RING}`}
            >
              <Plus size={13} />
              <span>Nouvelle lettre</span>
            </button>
          </div>

          {filteredLetters.length === 0 ? (
            <div className="bg-white p-8 rounded-xl border border-[#E1EAF8] text-center space-y-3 text-xs text-[#64748B]">
              <p className="text-sm font-medium text-[#050A38]">
                {coverLetters.length === 0
                  ? 'Vous n’avez encore aucune lettre de motivation.'
                  : 'Aucune lettre ne correspond à votre recherche.'}
              </p>
              {coverLetters.length === 0 && (
                <button
                  type="button"
                  onClick={() => createNewLetter({ cvId: activeCv?.id })}
                  className={`h-9 px-4 text-xs font-semibold text-white bg-[#0B56A4] hover:bg-[#082A73] rounded-lg cursor-pointer ${FOCUS_RING}`}
                >
                  Créer ma première lettre
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredLetters.map((letter) => {
                const isSelected = letter.id === activeLetter?.id;
                const stats = computeLetterMetrics(letter);
                const layout = getLetterLayoutConfig(letter.layoutStyle);
                const pages = paginateCoverLetter(letter).length;
                const dotColor = letter.accentOverride || layout.defaultPrimary;

                return (
                  <article
                    key={letter.id}
                    className={`bg-white p-5 rounded-xl border flex flex-col justify-between gap-4 transition-colors ${
                      isSelected ? 'border-[#0B56A4]' : 'border-[#E1EAF8] hover:border-[#0B56A4]/40'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#050A38] truncate">
                            {letter.docTitle}
                            {isSelected && (
                              <span className="ml-2 text-[11px] font-semibold text-[#0B56A4]">
                                Active
                              </span>
                            )}
                          </h3>
                          <p className="text-xs text-[#64748B] truncate mt-0.5">
                            {letter.recipient?.company || 'Destinataire'} · {letter.meta?.objectLine || ''}
                          </p>
                        </div>
                        <span
                          title={`Modèle ${layout.label}`}
                          className="w-3 h-3 rounded-full shrink-0 mt-1 border border-black/10"
                          style={{ backgroundColor: dotColor }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B]">
                        <span className="font-medium text-[#050A38]">{layout.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{stats.wordCount} mots</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {pages} {pages > 1 ? 'pages A4' : 'page A4'}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => selectLetter(letter.id)}
                        className={`h-9 px-3.5 bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        <FileEdit size={13} />
                        <span>Éditer</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => duplicateLetter(letter.id)}
                          title="Dupliquer cette lettre"
                          aria-label="Dupliquer cette lettre"
                          className={`w-9 h-9 text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <Copy size={14} />
                        </button>
                        {coverLetters.length > 1 &&
                          (confirmDeleteLetterId === letter.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteLetter(letter.id);
                                  setConfirmDeleteLetterId(null);
                                }}
                                className={`h-8 px-2.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer ${FOCUS_RING}`}
                              >
                                Confirmer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteLetterId(null)}
                                className={`h-8 px-2 text-[11px] font-semibold text-[#64748B] hover:bg-[#F4F8FF] rounded-lg cursor-pointer ${FOCUS_RING}`}
                              >
                                Annuler
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLetterId(letter.id)}
                              title="Supprimer cette lettre"
                              aria-label="Supprimer cette lettre"
                              className={`w-9 h-9 text-[#64748B] hover:text-red-600 hover:bg-red-50 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
