import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Bot,
  Check,
  Eye,
  GitBranch,
  GitCommitHorizontal,
  History,
  Loader2,
  Monitor,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Undo2,
  User,
  X,
} from 'lucide-react';
import {
  CVDocument,
  OnlineCVRecord,
  PortfolioRevisionDetailRecord,
} from '../../types/wemantche';
import { PORTFOLIO_TEMPLATES, resolvePortfolioTheme } from '../../data/portfolioTemplates';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { CVRenderer } from '../renderers/CVRenderer';
import {
  buildRevisionViewMeta,
  RevisionDiffItem,
} from '../../utils/onlineCvRevisions';

interface OnlineCvHistoryPanelProps {
  onlineCvId: string;
  currentRecord?: OnlineCVRecord | null;
  currentSnapshot?: CVDocument | null;
  hasUnsavedChanges?: boolean;
  savingCheckpoint?: boolean;
  onSaveCheckpoint?: (commitMessage: string) => Promise<boolean>;
  fetchRevisions: (onlineCvId: string) => Promise<PortfolioRevisionDetailRecord[]>;
  onRollback: (
    onlineCvId: string,
    revisionId: string
  ) => Promise<{
    onlineCv: OnlineCVRecord;
    snapshot: CVDocument;
    slugConflict?: boolean;
    requestedSlug?: string;
  }>;
  onRestored: (result: {
    onlineCv: OnlineCVRecord;
    snapshot: CVDocument;
    slugConflict?: boolean;
    requestedSlug?: string;
  }) => void;
  onNotify?: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

const DIFF_TONE_CLASS: Record<RevisionDiffItem['tone'], string> = {
  added: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  removed: 'bg-rose-50 text-rose-700 border-rose-200',
  changed: 'bg-amber-50 text-amber-800 border-amber-200',
  meta: 'bg-[#F0F4FF] text-[#3858e9] border-[#D7E0FF]',
};

export function OnlineCvHistoryPanel({
  onlineCvId,
  currentRecord = null,
  currentSnapshot = null,
  hasUnsavedChanges = false,
  savingCheckpoint = false,
  onSaveCheckpoint,
  fetchRevisions,
  onRollback,
  onRestored,
  onNotify,
}: OnlineCvHistoryPanelProps) {
  const [revisions, setRevisions] = useState<PortfolioRevisionDetailRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewRev, setPreviewRev] = useState<PortfolioRevisionDetailRecord | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmingPreview, setConfirmingPreview] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [checkpointMessage, setCheckpointMessage] = useState('');
  const [showCheckpointForm, setShowCheckpointForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchRevisions(onlineCvId);
      setRevisions(list);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Impossible de charger l’historique.'
      );
    } finally {
      setLoading(false);
    }
  }, [onlineCvId, fetchRevisions]);

  useEffect(() => {
    setConfirmingId(null);
    setConfirmingPreview(false);
    setPreviewRev(null);
    void load();
  }, [load]);

  useEffect(() => {
    if (!previewRev) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewRev(null);
        setConfirmingPreview(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewRev]);

  const enrichedRevisions = useMemo(() => {
    const nowMs = Date.now();
    const total = revisions.length;
    return revisions.map((rev, idx) => ({
      rev,
      meta: buildRevisionViewMeta(
        rev,
        idx,
        total,
        currentSnapshot,
        currentRecord,
        nowMs
      ),
    }));
  }, [revisions, currentSnapshot, currentRecord]);

  // First revision that differs from current state (ideal for 1-click "Revenir en arrière")
  const previousDistinctEntry = useMemo(
    () =>
      enrichedRevisions.find((entry) => !entry.meta.isIdenticalToCurrent) ||
      enrichedRevisions[0] ||
      null,
    [enrichedRevisions]
  );

  const previewEntry = useMemo(
    () =>
      previewRev
        ? enrichedRevisions.find((e) => e.rev.id === previewRev.id) || null
        : null,
    [enrichedRevisions, previewRev]
  );

  const currentThemeLabel = useMemo(() => {
    if (!currentSnapshot) return null;
    const id = resolvePortfolioTheme(currentSnapshot);
    return PORTFOLIO_TEMPLATES.find((t) => t.id === id)?.name || id;
  }, [currentSnapshot]);

  const handleRestore = async (rev: PortfolioRevisionDetailRecord) => {
    setRestoringId(rev.id);
    try {
      const result = await onRollback(onlineCvId, rev.id);
      onRestored(result);
      setPreviewRev(null);
      setConfirmingId(null);
      setConfirmingPreview(false);
      if (result.slugConflict) {
        onNotify?.(
          `Version restaurée (le lien « ${result.requestedSlug} » étant pris, le lien actuel a été conservé).`,
          'info'
        );
      } else {
        onNotify?.(
          'Version restaurée ! Votre ancienne version reste enregistrée dans l’historique.',
          'success'
        );
      }
      void load();
    } catch (err: unknown) {
      onNotify?.(
        err instanceof Error ? err.message : 'Restauration impossible.',
        'error'
      );
    } finally {
      setRestoringId(null);
    }
  };

  const handleSubmitCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveCheckpoint) return;
    const trimmed = checkpointMessage.trim();
    const ok = await onSaveCheckpoint(
      trimmed || 'Point de sauvegarde manuel'
    );
    if (ok) {
      setCheckpointMessage('');
      setShowCheckpointForm(false);
      void load();
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
          <GitBranch size={14} className="text-[#3858e9]" />
          <span>Versions (façon commits)</span>
          {revisions.length > 0 && (
            <span className="text-[10px] font-mono font-semibold text-[#5B7083] bg-[#F4F8FC] border border-[#DCE7F0] px-1.5 py-0.5 rounded">
              {revisions.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          title="Actualiser l’historique"
          aria-label="Actualiser l’historique"
          className="h-7 w-7 rounded-md bg-[#F4F8FC] hover:bg-[#EAF2F8] text-[#5B7083] flex items-center justify-center cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <p className="text-[11px] text-[#5B7083] leading-relaxed">
        Revenez à n’importe quelle version précédente en un clic. Chaque restauration
        conserve votre version actuelle dans la liste pour pouvoir repartir en avant.
      </p>

      {/* Quick actions: Step back 1 version + Save named checkpoint */}
      <div className="space-y-2">
        {previousDistinctEntry && (
          <div className="rounded-xl border border-[#D7E0FF] bg-[#F4F6FF] p-2.5 space-y-2">
            {confirmingId === `quick:${previousDistinctEntry.rev.id}` ? (
              <>
                <p className="text-[11px] text-[#1e1e1e] leading-snug">
                  Revenir à{' '}
                  <span className="font-mono font-bold">
                    v{previousDistinctEntry.meta.versionNumber} ·{' '}
                    {previousDistinctEntry.meta.shortHash}
                  </span>{' '}
                  ? Votre version actuelle sera sauvegardée.
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={restoringId !== null}
                    onClick={() => void handleRestore(previousDistinctEntry.rev)}
                    className="flex-1 h-7 px-2.5 rounded-lg bg-[#3858e9] hover:bg-[#2145e6] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {restoringId === previousDistinctEntry.rev.id ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Check size={12} />
                    )}
                    <span>Confirmer le retour</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingId(null)}
                    className="h-7 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#5B7083] text-[11px] font-medium cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                disabled={restoringId !== null}
                onClick={() => setConfirmingId(`quick:${previousDistinctEntry.rev.id}`)}
                className="w-full h-8 px-3 rounded-lg bg-[#3858e9] hover:bg-[#2145e6] text-white text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <Undo2 size={13} />
                <span className="truncate">
                  Revenir à la version précédente (v{previousDistinctEntry.meta.versionNumber})
                </span>
              </button>
            )}
          </div>
        )}

        {onSaveCheckpoint && (
          <div className="rounded-xl border border-[#DCE7F0] bg-[#FAFBFD] p-2.5">
            {!showCheckpointForm ? (
              <button
                type="button"
                onClick={() => setShowCheckpointForm(true)}
                className="w-full h-7 px-2.5 rounded-lg border border-dashed border-[#B6C7D8] hover:border-[#3858e9] hover:bg-white text-[#0B1F33] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Bookmark size={12} className="text-[#3858e9]" />
                <span>
                  {hasUnsavedChanges
                    ? 'Publier avec un message de version…'
                    : 'Créer un point de sauvegarde nommé…'}
                </span>
              </button>
            ) : (
              <form onSubmit={(e) => void handleSubmitCheckpoint(e)} className="space-y-2">
                <label className="block text-[10.5px] font-semibold text-[#0B1F33]">
                  Message de version (comme un commit)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={checkpointMessage}
                  onChange={(e) => setCheckpointMessage(e.target.value)}
                  placeholder="Ex. Avant refonte portfolio"
                  className="w-full h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[11.5px] text-[#0B1F33] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#3858e9] focus:ring-1 focus:ring-[#3858e9]"
                  autoFocus
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="submit"
                    disabled={savingCheckpoint}
                    className="flex-1 h-7 px-2.5 rounded-lg bg-[#0B1F33] hover:bg-[#1E3A5F] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {savingCheckpoint ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Save size={12} />
                    )}
                    <span>Enregistrer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCheckpointForm(false);
                      setCheckpointMessage('');
                    }}
                    className="h-7 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F1F5F9] text-[#5B7083] text-[11px] font-medium cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Commit Timeline */}
      {loading && revisions.length === 0 ? (
        <div className="py-10 flex flex-col items-center gap-2 text-xs text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#3858e9]" />
          <span>Chargement de l’historique…</span>
        </div>
      ) : error ? (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
          {error}
        </div>
      ) : (
        <div className="relative pl-5 space-y-2.5">
          {/* Vertical branch rail */}
          <span
            aria-hidden="true"
            className="absolute left-[7px] top-3 bottom-3 w-0.5 bg-[#DCE7F0]"
          />

          {/* HEAD node */}
          {currentRecord && (
            <div className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-[20px] top-3.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-4 ring-emerald-50 border border-white"
              />
              <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9.5px] font-mono font-bold tracking-wide">
                    ACTUELLE · HEAD
                  </span>
                  {hasUnsavedChanges && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9.5px] font-semibold">
                      Brouillon non publié
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-semibold text-[#0B1F33] truncate">
                  {currentRecord.title || 'CV en ligne'}
                </div>
                <div className="text-[10px] text-[#475569] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="font-mono">/{currentRecord.slug}</span>
                  <span>· {currentRecord.isPublic ? 'Public' : 'Privé'}</span>
                  {currentThemeLabel && <span>· {currentThemeLabel}</span>}
                </div>
              </div>
            </div>
          )}

          {revisions.length === 0 ? (
            <div className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-[19px] top-4 h-3 w-3 rounded-full bg-[#CBD5E1] border-2 border-white"
              />
              <div className="p-4 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center space-y-1.5">
                <History size={18} className="mx-auto text-[#94A3B8]" />
                <div className="text-xs font-bold text-[#0B1F33]">
                  Aucune version précédente
                </div>
                <p className="text-[11px] text-[#5B7083] leading-relaxed">
                  Dès la prochaine mise à jour (ou en créant un point de sauvegarde),
                  vos anciennes versions apparaîtront ici comme un historique de commits.
                </p>
              </div>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {enrichedRevisions.map(({ rev, meta }) => {
                const themeId = resolvePortfolioTheme(rev.previousSnapshot);
                const themeLabel =
                  PORTFOLIO_TEMPLATES.find((t) => t.id === themeId)?.name || themeId;
                const busy = restoringId === rev.id;
                const isConfirming = confirmingId === rev.id;

                const nodeColorClass =
                  meta.sourceKind === 'rollback'
                    ? 'bg-purple-600'
                    : meta.sourceKind === 'commit'
                      ? 'bg-[#0B1F33]'
                      : meta.sourceKind === 'mcp'
                        ? 'bg-indigo-600'
                        : 'bg-[#3858e9]';

                return (
                  <li key={rev.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[19px] top-4 h-3 w-3 rounded-full border-2 border-white ring-2 ring-[#DCE7F0] ${nodeColorClass}`}
                    />
                    <div
                      className={`p-2.5 rounded-xl border bg-white space-y-2 transition-colors ${
                        isConfirming
                          ? 'border-[#3858e9] ring-1 ring-[#3858e9]/25'
                          : 'border-[#DCE7F0] hover:border-[#B6C7D8]'
                      }`}
                    >
                      {/* Top row: version badge + hash + time */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#0B1F33] text-[10px] font-mono font-bold shrink-0">
                            <GitCommitHorizontal size={11} className="text-[#3858e9]" />
                            v{meta.versionNumber}
                          </span>
                          <span className="text-[10px] font-mono text-[#64748B] shrink-0">
                            {meta.shortHash}
                          </span>
                        </div>
                        <span
                          title={
                            Number.isNaN(new Date(rev.createdAt).getTime())
                              ? ''
                              : new Date(rev.createdAt).toLocaleString('fr-FR')
                          }
                          className="text-[10px] text-[#64748B] shrink-0"
                        >
                          {meta.relativeTime}
                        </span>
                      </div>

                      {/* Commit message */}
                      <div className="text-[11.5px] font-bold text-[#0B1F33] leading-snug break-words">
                        {rev.summary || 'Version enregistrée'}
                      </div>

                      {/* Source & theme meta */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#64748B]">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold ${
                            meta.sourceKind === 'mcp'
                              ? 'bg-indigo-50 text-indigo-700'
                              : meta.sourceKind === 'rollback'
                                ? 'bg-purple-50 text-purple-700'
                                : meta.sourceKind === 'commit'
                                  ? 'bg-slate-100 text-slate-800'
                                  : 'bg-[#EAF2F8] text-[#0057B8]'
                          }`}
                        >
                          {meta.sourceKind === 'mcp' ? (
                            <Bot size={10} />
                          ) : meta.sourceKind === 'rollback' ? (
                            <RotateCcw size={10} />
                          ) : meta.sourceKind === 'commit' ? (
                            <Bookmark size={10} />
                          ) : (
                            <User size={10} />
                          )}
                          {meta.sourceLabel}
                        </span>
                        <span>· {themeLabel}</span>
                        <span>· {rev.previousMeta.isPublic ? 'Public' : 'Privé'}</span>
                      </div>

                      {/* Diff pills vs HEAD */}
                      <div className="flex flex-wrap gap-1">
                        {meta.isIdenticalToCurrent ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] text-[9.5px] font-medium">
                            Identique à l’actuelle
                          </span>
                        ) : (
                          meta.diffsFromCurrent.slice(0, 4).map((diff) => (
                            <span
                              key={diff.key}
                              className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9.5px] font-semibold ${DIFF_TONE_CLASS[diff.tone]}`}
                            >
                              {diff.label}
                            </span>
                          ))
                        )}
                        {meta.diffsFromCurrent.length > 4 && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] text-[9.5px] font-medium">
                            +{meta.diffsFromCurrent.length - 4} autres
                          </span>
                        )}
                      </div>

                      {/* Actions / inline confirm */}
                      {isConfirming ? (
                        <div className="pt-1 border-t border-[#E2E8F0] space-y-1.5">
                          <p className="text-[10.5px] text-[#475569] leading-snug">
                            Remettre en ligne cette version ? La version actuelle sera
                            conservée dans l’historique.
                          </p>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRestore(rev)}
                              className="flex-1 h-7 px-2.5 rounded-lg bg-[#3858e9] hover:bg-[#2145e6] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              {busy ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Check size={12} />
                              )}
                              <span>Confirmer</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmingId(null)}
                              className="h-7 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#5B7083] text-[11px] font-medium cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewRev(rev);
                              setConfirmingPreview(false);
                            }}
                            className="flex-1 h-7 px-2.5 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Eye size={12} />
                            <span>Aperçu</span>
                          </button>
                          <button
                            type="button"
                            disabled={restoringId !== null}
                            onClick={() => setConfirmingId(rev.id)}
                            className="flex-1 h-7 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F4F6FF] hover:border-[#3858e9] text-[#0B1F33] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            {busy ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <RotateCcw size={12} />
                            )}
                            <span>Revenir ici</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Visual Snapshot Preview Modal */}
      {previewRev && (
        <div
          onClick={() => {
            setPreviewRev(null);
            setConfirmingPreview(false);
          }}
          className="fixed inset-0 z-50 bg-[#0B1F33]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu d’une ancienne version"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl h-[90vh] bg-white rounded-2xl shadow-2xl border border-[#DCE7F0] flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#DCE7F0] bg-[#F8FAFC] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0B1F33]">
                    {previewEntry && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#E2E8F0] text-[#0B1F33] text-[10px] font-mono font-bold shrink-0">
                        v{previewEntry.meta.versionNumber} · {previewEntry.meta.shortHash}
                      </span>
                    )}
                    <span className="truncate">{previewRev.summary}</span>
                  </div>
                  <div className="text-[10.5px] text-[#5B7083]">
                    Lien : <span className="font-mono">/{previewRev.previousMeta.slug}</span> ·{' '}
                    {previewRev.previousMeta.isPublic ? 'Public' : 'Privé'} ·{' '}
                    {new Date(previewRev.createdAt).toLocaleString('fr-FR')}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center rounded-lg border border-[#DCE7F0] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('desktop')}
                      className={`h-7 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        previewViewport === 'desktop'
                          ? 'bg-[#3858e9] text-white'
                          : 'text-[#5B7083]'
                      }`}
                    >
                      <Monitor size={12} />
                      <span className="hidden sm:inline">Bureau</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('mobile')}
                      className={`h-7 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        previewViewport === 'mobile'
                          ? 'bg-[#3858e9] text-white'
                          : 'text-[#5B7083]'
                      }`}
                    >
                      <Smartphone size={12} />
                      <span className="hidden sm:inline">Mobile</span>
                    </button>
                  </div>

                  {confirmingPreview ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={restoringId === previewRev.id}
                        onClick={() => void handleRestore(previewRev)}
                        className="h-8 px-3 rounded-lg bg-[#3858e9] hover:bg-[#2145e6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {restoringId === previewRev.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Check size={13} />
                        )}
                        <span>Confirmer</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingPreview(false)}
                        className="h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white text-[#5B7083] text-xs font-medium cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={restoringId === previewRev.id}
                      onClick={() => setConfirmingPreview(true)}
                      className="h-8 px-3 rounded-lg bg-[#3858e9] hover:bg-[#2145e6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <RotateCcw size={13} />
                      <span>Revenir à cette version</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setPreviewRev(null);
                      setConfirmingPreview(false);
                    }}
                    aria-label="Fermer l’aperçu"
                    className="h-8 w-8 rounded-lg border border-[#DCE7F0] bg-white hover:bg-slate-100 text-[#0B1F33] flex items-center justify-center cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              {previewEntry && previewEntry.meta.diffsFromCurrent.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E2E8F0]">
                  <span className="text-[10px] font-semibold text-[#5B7083]">
                    Différences vs version actuelle :
                  </span>
                  {previewEntry.meta.diffsFromCurrent.map((diff) => (
                    <span
                      key={diff.key}
                      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold ${DIFF_TONE_CLASS[diff.tone]}`}
                    >
                      {diff.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto bg-[#D5E2EE] p-4 flex justify-center">
              <div
                className={`bg-white shadow-xl rounded-xl overflow-hidden transition-all ${
                  previewViewport === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
                }`}
              >
                {resolvePortfolioTheme(previewRev.previousSnapshot) === 'classic-a4' ? (
                  <div className="p-6 flex justify-center bg-[#EFF4FA]">
                    <CVRenderer doc={previewRev.previousSnapshot} />
                  </div>
                ) : (
                  <PortfolioRenderer
                    doc={previewRev.previousSnapshot}
                    themeId={resolvePortfolioTheme(previewRev.previousSnapshot)}
                    showContact={previewRev.previousMeta.showContact}
                    editMode
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
