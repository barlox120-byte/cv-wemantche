import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileEdit,
  FileUp,
  Heart,
  LayoutGrid,
  Mail,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { CVDocument } from '../../types/wemantche';
import { computeLetterMetrics } from '../../utils/coverLetterHelpers';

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

  const filteredLetters = useMemo(() => {
    const q = (query.trim() || searchQuery.trim()).toLowerCase();
    if (!q) return coverLetters;
    return coverLetters.filter((letter) =>
      `${letter.docTitle} ${letter.recipient.company} ${letter.meta.objectLine} ${letter.sender.fullName}`
        .toLowerCase()
        .includes(q)
    );
  }, [coverLetters, query, searchQuery]);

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
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#DCE7F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5B7083]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un CV par titre, poste ou modèle…"
            aria-label="Rechercher dans mes CV"
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-[#F4F8FC] border border-[#DCE7F0] rounded-full text-[#0B1F33] focus:bg-white focus:outline-none focus:border-[#0057B8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openImportModal}
            className="px-3.5 py-2 bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] border border-[#DCE7F0] text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
            className="px-3.5 py-2 bg-white hover:bg-[#F4F8FC] text-[#0B1F33] border border-[#DCE7F0] text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <LayoutGrid size={14} className="text-[#0057B8]" />
            <span>Modèles A4 (20)</span>
          </button>

          <button
            type="button"
            onClick={() => createNewCv()}
            className="px-4 py-2 bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0057B8] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus size={14} />
            <span>Créer un CV</span>
          </button>
        </div>
      </div>

      {/* Favorite Templates Quick Strip */}
      {favoriteTemplates.length > 0 && (
        <div className="bg-white p-4 rounded-2xl border border-[#DCE7F0] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
              <Heart size={13} className="text-red-500 fill-red-500" />
              <span>Modèles favoris ({favoriteTemplates.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setRoute('templates')}
              className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
            >
              Voir les 20 modèles
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {favoriteTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => openTemplateInStudio(tpl.id)}
                className="px-3 py-1.5 rounded-full bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] inline-flex items-center gap-2 text-xs font-semibold text-[#0B1F33] cursor-pointer transition-colors"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: tpl.color.hex }}
                />
                <span>{tpl.name}</span>
                <span className="text-[10px] text-[#0057B8]">Appliquer →</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* CV Documents List */}
      {filteredCvs.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-[#DCE7F0] text-center space-y-3">
          <p className="text-sm font-semibold text-[#0B1F33]">
            Aucun CV ne correspond à votre recherche.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0057B8] rounded-full cursor-pointer"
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
                    ? 'border-[#0057B8] shadow-[0_6px_20px_rgba(0,87,184,0.10)]'
                    : 'border-[#DCE7F0] hover:border-[#0057B8]/40'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0B1F33] truncate">
                        {doc.docTitle || doc.personal.fullName}
                      </h3>
                      <p className="text-xs text-[#5B7083] truncate">
                        {doc.personal.fullName || 'Candidat'} · {doc.personal.title || 'Poste'}
                      </p>
                    </div>
                    <span
                      title={`Modèle ${tpl.name}`}
                      className="w-3 h-3 rounded-full shrink-0 mt-1 border border-black/10"
                      style={{ backgroundColor: dotColor }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B7083]">
                    <span className="font-semibold text-[#0B1F33]">{tpl.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Complétude {pct}%</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{doc.experiences.length} exp.</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formattedDate}</span>
                  </div>

                  <div className="w-full h-1.5 bg-[#EAF2F8] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0057B8] rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#DCE7F0]/70 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => selectCv(doc.id)}
                      className="px-3.5 py-2 bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0057B8] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <FileEdit size={13} />
                      <span>Ouvrir dans Studio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openCoverLetterForCv(doc.id)}
                      className="px-3 py-2 bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Mail size={13} />
                      <span>Lettre</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => duplicateCv(doc.id)}
                      title="Dupliquer"
                      aria-label="Dupliquer ce CV"
                      className="p-2 text-[#5B7083] hover:text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-full cursor-pointer"
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportOne(doc)}
                      title="Télécharger JSON"
                      aria-label="Exporter ce CV en JSON"
                      className="p-2 text-[#5B7083] hover:text-[#0057B8] bg-[#F4F8FC] border border-[#DCE7F0] rounded-full cursor-pointer"
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCv(doc.id)}
                      title="Supprimer"
                      aria-label="Supprimer ce CV"
                      className="p-2 text-[#5B7083] hover:text-red-600 bg-[#F4F8FC] border border-[#DCE7F0] rounded-full cursor-pointer"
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

      {/* Saved Cover Letters Section */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0B1F33]">
              Mes lettres de motivation ({coverLetters.length})
            </h2>
            <p className="text-xs text-[#5B7083]">
              Lettres assorties à vos CV et prêtes à imprimer au format A4.
            </p>
          </div>
          <button
            type="button"
            onClick={() => createNewLetter({ cvId: activeCv.id })}
            className="px-3.5 py-2 bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus size={14} />
            <span>Nouvelle lettre</span>
          </button>
        </div>

        {filteredLetters.length === 0 ? (
          <div className="bg-white p-6 rounded-2xl border border-[#DCE7F0] text-center text-xs text-[#5B7083]">
            Aucune lettre ne correspond à votre recherche.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredLetters.map((letter) => {
              const isSelected = letter.id === activeLetter.id;
              const stats = computeLetterMetrics(letter);
              const tpl =
                CV_TEMPLATES.find((t) => t.id === letter.templateId) || DEFAULT_CV_TEMPLATE;
              const dotColor = letter.accentOverride || tpl.color.hex;
              return (
                <article
                  key={letter.id}
                  className={`bg-white p-5 rounded-2xl border flex flex-col justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'border-[#0057B8] shadow-[0_6px_20px_rgba(0,87,184,0.10)]'
                      : 'border-[#DCE7F0] hover:border-[#0057B8]/40'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#0B1F33] truncate">
                          {letter.docTitle}
                        </h3>
                        <p className="text-xs text-[#5B7083] truncate">
                          {letter.recipient.company || 'Destinataire'} · {letter.meta.objectLine}
                        </p>
                      </div>
                      <span
                        className="w-3 h-3 rounded-full shrink-0 mt-1 border border-black/10"
                        style={{ backgroundColor: dotColor }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B7083]">
                      <span className="font-semibold text-[#0B1F33]">{tpl.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{stats.wordCount} mots</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{stats.pct}%</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#DCE7F0]/70 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => selectLetter(letter.id)}
                      className="px-3.5 py-2 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Mail size={13} />
                      <span>Éditer la lettre</span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => duplicateLetter(letter.id)}
                        title="Dupliquer cette lettre"
                        aria-label="Dupliquer cette lettre"
                        className="p-2 text-[#5B7083] hover:text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-full cursor-pointer"
                      >
                        <Copy size={13} />
                      </button>
                      {coverLetters.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteLetter(letter.id)}
                          title="Supprimer cette lettre"
                          aria-label="Supprimer cette lettre"
                          className="p-2 text-[#5B7083] hover:text-red-600 bg-[#F4F8FC] border border-[#DCE7F0] rounded-full cursor-pointer"
                        >
                          <Trash2 size={13} />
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
    </div>
  );
}
