import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileEdit,
  Globe,
  Inbox,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { CVDocument, OnlineCVRecord } from '../../types/wemantche';
import {
  PORTFOLIO_TEMPLATES,
  resolvePortfolioTheme,
} from '../../data/portfolioTemplates';
import { normalizePortfolioData } from '../../utils/portfolioHelpers';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(fullName?: string): string {
  return (fullName || 'CV')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function OnlineCvCardPreview({
  doc,
  slug,
}: {
  doc: CVDocument;
  slug?: string;
}) {
  const themeId = resolvePortfolioTheme(doc);
  const meta =
    PORTFOLIO_TEMPLATES.find((t) => t.id === themeId) || PORTFOLIO_TEMPLATES[0];
  const portfolio = normalizePortfolioData(doc, themeId);
  const accent = portfolio.style?.accentColor || meta.defaultAccent;
  const bg = meta.canvasBg;
  const surface = meta.surfaceBg;
  const ink = meta.inkColor;
  const isDark = meta.isDark;
  const muted = isDark ? 'rgba(248,250,252,0.62)' : 'rgba(22,18,14,0.58)';
  const line = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.09)';

  const displayName = doc.personal?.fullName || doc.docTitle || 'Votre nom';
  const displayHeadline =
    (portfolio.headline || doc.personal?.title || 'Profil professionnel').trim();
  const displayPhoto = doc.personal?.photoDataUrl;
  const skillNames = (doc.skills || []).slice(0, 3).map((s) => s.name);
  const projectsCount = (doc.projects || []).length;
  const expCount = (doc.experiences || []).length;

  return (
    <div
      className="w-full aspect-[16/11] flex flex-col overflow-hidden rounded-t-md border border-[#DCE7F0]/80 border-b-0 shadow-sm select-none pointer-events-none transition-transform duration-200 group-hover:-translate-y-0.5"
      style={{ backgroundColor: bg }}
    >
      {/* Mini Browser Chrome */}
      <div
        className="h-5 px-2.5 flex items-center justify-between gap-2 shrink-0 border-b"
        style={{
          backgroundColor: isDark ? '#151715' : '#F8FAFC',
          borderColor: line,
        }}
      >
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
        </div>
        <span
          className="text-[7.5px] font-mono truncate max-w-[140px]"
          style={{ color: isDark ? '#94A3B8' : '#64748B' }}
        >
          {slug ? `?cv=${slug}` : 'brouillon-web'}
        </span>
      </div>

      {/* Mini Live Portfolio Surface */}
      <div className="flex-1 p-3 flex flex-col justify-between min-h-0">
        {/* Mini Navbar */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: line }}>
          <span className="text-[7.5px] font-extrabold tracking-wide truncate" style={{ color: ink }}>
            {displayName}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-4 h-1 rounded-full" style={{ backgroundColor: muted, opacity: 0.45 }} />
            <span className="w-5 h-1 rounded-full" style={{ backgroundColor: muted, opacity: 0.45 }} />
            <span className="w-6 h-2.5 rounded-full" style={{ backgroundColor: accent }} />
          </div>
        </div>

        {/* Mini Hero */}
        {themeId === 'classic-a4' ? (
          <div className="flex-1 my-2 mx-auto w-[72%] bg-white border border-[#DCE7F0] rounded-[3px] shadow-xs p-2 flex gap-2 min-h-0">
            <div className="w-[34%] bg-[#0F2740] rounded-[2px] p-1.5 flex flex-col items-center gap-1">
              {displayPhoto ? (
                <img
                  src={displayPhoto}
                  alt=""
                  className="w-6 h-6 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-white/15 text-white text-[7px] font-bold flex items-center justify-center">
                  {getInitials(displayName)}
                </div>
              )}
              <span className="w-full h-1 rounded-full bg-white/50" />
              <span className="w-4/5 h-1 rounded-full bg-white/30" />
              <span className="w-full h-1 rounded-full bg-white/25" />
            </div>
            <div className="flex-1 flex flex-col gap-1 min-w-0">
              <span className="text-[8px] font-bold text-[#0F2740] truncate leading-tight">
                {displayName}
              </span>
              <span className="text-[6.5px] text-[#0B56A4] truncate leading-tight">
                {doc.personal?.title || 'Profil professionnel'}
              </span>
              <span className="w-full h-1 rounded-full bg-[#E2E8F0] mt-1" />
              <span className="w-5/6 h-1 rounded-full bg-[#E2E8F0]" />
              <span className="w-2/3 h-1 rounded-full bg-[#E2E8F0]" />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-between gap-2.5 py-1.5 min-h-0">
            <div className="flex-1 min-w-0 space-y-1">
              <p
                className="text-[11px] font-extrabold leading-[1.12] line-clamp-2"
                style={{ color: ink }}
              >
                {displayHeadline}
              </p>
              <p className="text-[7px] leading-snug line-clamp-2" style={{ color: muted }}>
                {portfolio.subheadline || doc.personal?.summary || 'Découvrez mon parcours et mes réalisations.'}
              </p>
              {skillNames.length > 0 && (
                <div className="flex items-center gap-1 pt-0.5 overflow-hidden">
                  {skillNames.map((sk, idx) => (
                    <span
                      key={idx}
                      className="text-[6.5px] font-semibold px-1.5 py-0.5 rounded-full truncate max-w-[54px]"
                      style={{
                        backgroundColor: surface,
                        color: ink,
                        border: `1px solid ${line}`,
                      }}
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {displayPhoto ? (
              <div
                className="w-12 h-14 rounded-lg overflow-hidden shrink-0 border"
                style={{ borderColor: accent }}
              >
                <img
                  src={displayPhoto}
                  alt=""
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : (
              <div
                className="w-12 h-14 rounded-lg shrink-0 flex items-center justify-center font-extrabold text-xs"
                style={{
                  backgroundColor: accent,
                  color: isDark ? '#0D0E0D' : '#FFFFFF',
                }}
              >
                {getInitials(displayName)}
              </div>
            )}
          </div>
        )}

        {/* Mini Metrics Row */}
        <div
          className="pt-1.5 border-t flex items-center justify-between gap-2 text-[6.8px] font-mono tabular-nums"
          style={{ borderColor: line, color: muted }}
        >
          <span>{projectsCount} proj.</span>
          <span>{expCount} exp.</span>
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: accent }}
          />
        </div>
      </div>
    </div>
  );
}

function OnlineCvDocumentCard({
  doc,
  record,
  isActive,
  copiedSlug,
  deletingId,
  onOpen,
  onCopySlug,
  onDeleteOnlineCv,
}: {
  doc: CVDocument;
  record: OnlineCVRecord | null;
  isActive: boolean;
  copiedSlug: string | null;
  deletingId: string | null;
  onOpen: () => void;
  onCopySlug: (slug: string) => void;
  onDeleteOnlineCv: (record: OnlineCVRecord) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const themeId = resolvePortfolioTheme(doc);
  const themeMeta =
    PORTFOLIO_TEMPLATES.find((t) => t.id === themeId) || PORTFOLIO_TEMPLATES[0];

  const isPublished = Boolean(record);
  const isPublic = Boolean(record?.isPublic);
  const statusColor = !isPublished
    ? '#D97706'
    : isPublic
      ? '#16A34A'
      : '#64748B';
  const statusText = !isPublished ? 'Brouillon' : isPublic ? 'Public' : 'Privé';
  const dateLabel = formatShortDate(record?.updatedAt || doc.updatedAt);
  const liveHref = record?.slug ? `/?cv=${encodeURIComponent(record.slug)}` : '';

  return (
    <article
      className={`group bg-white rounded-xl border overflow-hidden flex flex-col transition-all duration-150 ${
        isActive
          ? 'border-[#0B56A4]/70 shadow-sm shadow-[#0B56A4]/10'
          : 'border-[#E1EAF8] hover:border-[#0B56A4]/50 hover:shadow-md hover:shadow-[#050A38]/6'
      }`}
    >
      {/* Clickable Live Web Preview */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ouvrir le CV en ligne ${doc.docTitle || doc.personal?.fullName || 'Sans titre'}`}
        className={`relative block w-full bg-[#F4F8FF] border-b border-[#E1EAF8] cursor-pointer text-left overflow-hidden ${FOCUS_RING}`}
      >
        <div className="p-3 pb-0">
          <OnlineCvCardPreview doc={doc} slug={record?.slug} />
        </div>
        <div className="absolute inset-0 bg-[#050A38]/0 group-hover:bg-[#050A38]/12 transition-colors flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3.5 py-2 rounded-lg bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md">
            <FileEdit size={13} />
            <span>Ouvrir dans l&apos;éditeur</span>
          </span>
        </div>
      </button>

      {/* Card Footer */}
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
              style={{ backgroundColor: statusColor }}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#334155] shrink-0">{statusText}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{themeMeta.name}</span>
          </div>

          {record && (
            <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-[#64748B] font-mono tabular-nums">
              <span className="truncate">/?cv={record.slug}</span>
              <span className="inline-flex items-center gap-0.5 shrink-0">
                <Eye size={10} />
                {record.viewsCount}
              </span>
            </div>
          )}

          {dateLabel && (
            <div className="mt-0.5 text-[10.5px] text-[#94A3B8] font-mono tabular-nums">
              {isPublished ? `Mis à jour le ${dateLabel}` : `Modifié le ${dateLabel}`}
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
            {record && (
              <button
                type="button"
                onClick={() => onCopySlug(record.slug)}
                title="Copier le lien public"
                aria-label="Copier le lien public"
                className={`w-7 h-7 rounded-md text-[#64748B] hover:text-[#0B56A4] hover:bg-[#F4F8FF] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {copiedSlug === record.slug ? (
                  <Check size={13} className="text-[#16A34A]" />
                ) : (
                  <Copy size={13} />
                )}
              </button>
            )}

            {record?.isPublic && (
              <a
                href={liveHref}
                target="_blank"
                rel="noopener noreferrer"
                title="Ouvrir la page publique"
                aria-label="Ouvrir la page publique"
                className={`w-7 h-7 rounded-md text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] flex items-center justify-center transition-colors ${FOCUS_RING}`}
              >
                <ExternalLink size={13} />
              </a>
            )}

            {record &&
              (confirmDelete ? (
                <div className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    disabled={deletingId === record.id}
                    onClick={() => {
                      onDeleteOnlineCv(record);
                      setConfirmDelete(false);
                    }}
                    className={`h-7 px-2 text-[10.5px] font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-md cursor-pointer ${FOCUS_RING}`}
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
                  title="Retirer ce CV en ligne"
                  aria-label="Retirer ce CV en ligne"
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

export function OnlineCvDocumentsHub({
  cvList,
  selectedCvId,
  onlineByCvId,
  unreadMessagesCount,
  copiedSlug,
  deletingId,
  onOpenEditorForCv,
  onCreateNewCv,
  onCopySlug,
  onDeleteOnlineCv,
  onGoToStats,
  onGoToMessages,
  onGoToTalents,
}: {
  cvList: CVDocument[];
  selectedCvId: string;
  onlineByCvId: Map<string, OnlineCVRecord>;
  unreadMessagesCount: number;
  copiedSlug: string | null;
  deletingId: string | null;
  onOpenEditorForCv: (cvId: string) => void;
  onCreateNewCv: () => void;
  onCopySlug: (slug: string) => void;
  onDeleteOnlineCv: (record: OnlineCVRecord) => void;
  onGoToStats: () => void;
  onGoToMessages: () => void;
  onGoToTalents: () => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const normalizedQuery = query.trim().toLowerCase();

  const stats = useMemo(() => {
    let publishedCount = 0;
    let totalViews = 0;
    for (const doc of cvList) {
      const rec = onlineByCvId.get(doc.id);
      if (rec) {
        publishedCount += 1;
        totalViews += rec.viewsCount || 0;
      }
    }
    return {
      publishedCount,
      draftCount: Math.max(0, cvList.length - publishedCount),
      totalViews,
    };
  }, [cvList, onlineByCvId]);

  const filteredCvs = useMemo(() => {
    return cvList.filter((doc) => {
      const rec = onlineByCvId.get(doc.id);
      if (statusFilter === 'published' && !rec) return false;
      if (statusFilter === 'draft' && rec) return false;
      if (!normalizedQuery) return true;
      const themeName =
        PORTFOLIO_TEMPLATES.find((t) => t.id === resolvePortfolioTheme(doc))?.name || '';
      return `${doc.docTitle || ''} ${doc.personal?.fullName || ''} ${doc.personal?.title || ''} ${rec?.slug || ''} ${themeName}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [cvList, onlineByCvId, normalizedQuery, statusFilter]);

  return (
    <div className="min-h-[calc(100vh-116px)] lg:min-h-[calc(100vh-104px)] bg-[#F4F8FF] px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
              <Globe size={18} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#050A38]">
                Mes CV en ligne
                <span className="ml-2 text-sm font-mono font-medium text-[#64748B] tabular-nums">
                  ({cvList.length})
                </span>
              </h1>
              <p className="text-xs sm:text-[13px] text-[#64748B]">
                Choisissez un CV pour éditer sa page web, copier son lien public ou en créer un nouveau.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoToStats}
              className={`h-9 px-3 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <BarChart3 size={14} className="text-[#0B56A4]" />
              <span>Statistiques</span>
            </button>
            <button
              type="button"
              onClick={onGoToMessages}
              className={`h-9 px-3 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Inbox size={14} className="text-[#0B56A4]" />
              <span>Messages</span>
              {unreadMessagesCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#0B56A4] text-white text-[10px] font-mono tabular-nums leading-none">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onGoToTalents}
              className={`h-9 px-3 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Users size={14} className="text-[#0B56A4]" />
              <span>Annuaire</span>
            </button>
            <button
              type="button"
              onClick={onCreateNewCv}
              className={`h-9 px-4 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shadow-xs ${FOCUS_RING}`}
            >
              <Plus size={14} />
              <span>Nouveau CV</span>
            </button>
          </div>
        </div>

        {/* Search & Status Strip */}
        {cvList.length > 0 && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
              <div
                role="tablist"
                aria-label="Filtrer par statut de publication"
                className="inline-flex items-center gap-1 p-1 bg-white border border-[#E1EAF8] rounded-xl self-start shrink-0"
              >
                {(
                  [
                    { id: 'all', label: `Tout (${cvList.length})` },
                    { id: 'published', label: `En ligne (${stats.publishedCount})` },
                    { id: 'draft', label: `Brouillons (${stats.draftCount})` },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === opt.id}
                    onClick={() => setStatusFilter(opt.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                      statusFilter === opt.id
                        ? 'bg-[#E7F0FF] text-[#0B56A4]'
                        : 'text-[#64748B] hover:text-[#050A38]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="relative flex-1 max-w-sm min-w-[200px]">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un CV en ligne…"
                  aria-label="Rechercher un CV en ligne"
                  className={`w-full h-9 pl-8.5 pr-3 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] placeholder:text-[#94A3B8] focus:border-[#0B56A4] ${FOCUS_RING}`}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11.5px] font-medium text-[#334155] font-mono tabular-nums whitespace-nowrap">
              <span>
                En ligne :{' '}
                <span className="font-bold text-[#050A38]">{stats.publishedCount}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Vues :{' '}
                <span className="font-bold text-[#0B56A4]">{stats.totalViews}</span>
              </span>
              {(normalizedQuery || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('all');
                  }}
                  className="text-xs font-sans font-medium text-[#0B56A4] hover:underline cursor-pointer"
                >
                  Réinitialiser
                </button>
              )}
            </div>
          </div>
        )}

        {/* Document Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {/* Create New Online CV Tile */}
          <button
            type="button"
            onClick={onCreateNewCv}
            className={`group rounded-xl border-2 border-dashed border-[#BFD4F2] hover:border-[#0B56A4] bg-white/75 hover:bg-[#E7F0FF]/55 p-6 min-h-[268px] flex flex-col items-center justify-center gap-3 text-center cursor-pointer transition-all ${FOCUS_RING}`}
          >
            <div className="w-12 h-12 rounded-full bg-[#E7F0FF] group-hover:bg-[#0B56A4] text-[#0B56A4] group-hover:text-white flex items-center justify-center transition-colors">
              <Plus size={22} />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#050A38] group-hover:text-[#0B56A4] transition-colors">
                Créer un CV en ligne
              </div>
              <p className="text-xs text-[#64748B] max-w-[220px] leading-relaxed">
                Démarrez depuis un nouveau CV et publiez-le sous votre lien personnalisé.
              </p>
            </div>
          </button>

          {filteredCvs.map((doc) => (
            <OnlineCvDocumentCard
              key={doc.id}
              doc={doc}
              record={onlineByCvId.get(doc.id) || null}
              isActive={doc.id === selectedCvId}
              copiedSlug={copiedSlug}
              deletingId={deletingId}
              onOpen={() => onOpenEditorForCv(doc.id)}
              onCopySlug={onCopySlug}
              onDeleteOnlineCv={onDeleteOnlineCv}
            />
          ))}
        </div>

        {/* Empty State */}
        {(normalizedQuery || statusFilter !== 'all') && filteredCvs.length === 0 && (
          <div className="bg-white border border-[#E1EAF8] rounded-xl p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[#050A38]">
              Aucun CV en ligne ne correspond à ce filtre.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStatusFilter('all');
              }}
              className={`h-8 px-3.5 rounded-lg bg-[#E7F0FF] hover:bg-[#DCE7F8] text-[#0B56A4] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
            >
              Afficher tous les CV
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
