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
import { CVDocument } from '../../types/wemantche';

function computeCompleteness(doc: CVDocument): number {
  const checks = [
    Boolean(doc.personal.fullName.trim()),
    Boolean(doc.personal.title.trim()),
    Boolean(doc.personal.email.trim()),
    Boolean(doc.personal.phone.trim() || doc.personal.location.trim()),
    doc.personal.summary.trim().length >= 30,
    doc.experiences.length >= 1,
    doc.education.length >= 1,
    doc.skills.length >= 3,
    doc.languages.length >= 1,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export function DashboardDocumentsTab({
  searchQuery = '',
}: {
  searchQuery?: string;
}) {
  const {
    cvList,
    activeCv,
    selectCv,
    createNewCv,
    duplicateCv,
    deleteCv,
    openImportModal,
    favoriteTemplateIds,
    openTemplateInStudio,
    setRoute,
    notify,
  } = useWemantche();

  const [query, setQuery] = useState('');

  const filteredCvs = useMemo(() => {
    const q = (query.trim() || searchQuery.trim()).toLowerCase();
    if (!q) return cvList;
    return cvList.filter((doc) => {
      const tplName =
        CV_TEMPLATES.find((t) => t.id === doc.templateId)?.name || DEFAULT_CV_TEMPLATE.name;
      return `${doc.docTitle} ${doc.personal.fullName} ${doc.personal.title} ${tplName}`
        .toLowerCase()
        .includes(q);
    });
  }, [cvList, query, searchQuery]);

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
    a.download = `${(doc.docTitle || doc.personal.fullName || 'cv')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Fichier JSON téléchargé.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Search + Import + Gallery + Create New CV */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E6EAE8] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7571]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un CV par titre, poste ou modèle…"
            aria-label="Rechercher dans mes CV"
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-[#F7F8F7] border border-[#E4E8E6] rounded-full focus:outline-none focus:border-[#155C3D]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openImportModal}
            className="px-3.5 py-2 bg-[#EAF3EE] hover:bg-[#DCECE3] text-[#155C3D] border border-[#D4E6DC] text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <FileUp size={14} />
            <span>Importer PDF / Word</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRoute('templates');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3.5 py-2 bg-white hover:bg-[#F3F5F4] text-[#111827] border border-[#DCE2DF] text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <LayoutGrid size={14} className="text-[#155C3D]" />
            <span>Modèles (12)</span>
          </button>

          <button
            type="button"
            onClick={() => createNewCv()}
            className="px-4 py-2 bg-gradient-to-r from-[#11452F] to-[#1C744D] hover:from-[#0D3524] hover:to-[#155C3D] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus size={14} />
            <span>Créer un CV</span>
          </button>
        </div>
      </div>

      {/* Favorite Templates Quick Strip */}
      {favoriteTemplates.length > 0 && (
        <div className="bg-white p-4 rounded-2xl border border-[#E6EAE8] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111827]">
              <Heart size={13} className="text-red-500 fill-red-500" />
              <span>Modèles favoris ({favoriteTemplates.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setRoute('templates')}
              className="text-[11px] font-semibold text-[#155C3D] hover:underline cursor-pointer"
            >
              Voir les 12 modèles
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {favoriteTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => openTemplateInStudio(tpl.id)}
                className="px-3 py-1.5 rounded-full bg-[#F7F8F7] hover:bg-[#EAF3EE] border border-[#E4E8E6] inline-flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer transition-colors"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: tpl.color.hex }}
                />
                <span>{tpl.name}</span>
                <span className="text-[10px] text-[#155C3D]">Appliquer →</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* CV Documents List */}
      {filteredCvs.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-[#E6EAE8] text-center space-y-3">
          <p className="text-sm font-semibold text-[#111827]">
            Aucun CV ne correspond à votre recherche.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#155C3D] rounded-full cursor-pointer"
          >
            Afficher tous mes CV
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCvs.map((doc) => {
            const pct = computeCompleteness(doc);
            const isActive = doc.id === activeCv.id;
            const tpl =
              CV_TEMPLATES.find((t) => t.id === doc.templateId) || DEFAULT_CV_TEMPLATE;
            const dotColor = doc.accentOverride || tpl.color.hex;
            const formattedDate = new Date(doc.updatedAt).toLocaleDateString('fr-FR', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });

            return (
              <article
                key={doc.id}
                className={`bg-white p-5 rounded-2xl border flex flex-col justify-between gap-4 transition-colors ${
                  isActive
                    ? 'border-[#155C3D] shadow-[0_6px_20px_rgba(21,92,61,0.08)]'
                    : 'border-[#E6EAE8] hover:border-[#155C3D]/40'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#111827] truncate">
                        {doc.docTitle || doc.personal.fullName}
                      </h3>
                      <p className="text-xs text-[#6B7571] truncate">
                        {doc.personal.fullName || 'Candidat'} · {doc.personal.title || 'Poste'}
                      </p>
                    </div>
                    <span
                      title={`Modèle ${tpl.name}`}
                      className="w-3 h-3 rounded-full shrink-0 mt-1 border border-black/10"
                      style={{ backgroundColor: dotColor }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B7571]">
                    <span className="font-semibold text-[#111827]">{tpl.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Complétude {pct}%</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{doc.experiences.length} exp.</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formattedDate}</span>
                  </div>

                  <div className="w-full h-1.5 bg-[#EAF3EE] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1A6B47] rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E6EAE8]/70 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => selectCv(doc.id)}
                    className="px-3.5 py-2 bg-gradient-to-r from-[#11452F] to-[#1C744D] hover:from-[#0D3524] hover:to-[#155C3D] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FileEdit size={13} />
                    <span>Ouvrir dans Studio</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => duplicateCv(doc.id)}
                      title="Dupliquer"
                      aria-label="Dupliquer ce CV"
                      className="p-2 text-[#6B7571] hover:text-[#111827] bg-[#F7F8F7] border border-[#E4E8E6] rounded-full cursor-pointer"
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportOne(doc)}
                      title="Télécharger JSON"
                      aria-label="Exporter ce CV en JSON"
                      className="p-2 text-[#6B7571] hover:text-[#155C3D] bg-[#F7F8F7] border border-[#E4E8E6] rounded-full cursor-pointer"
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCv(doc.id)}
                      title="Supprimer"
                      aria-label="Supprimer ce CV"
                      className="p-2 text-[#6B7571] hover:text-red-600 bg-[#F7F8F7] border border-[#E4E8E6] rounded-full cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
