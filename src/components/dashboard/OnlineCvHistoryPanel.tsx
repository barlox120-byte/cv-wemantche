import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Eye,
  History,
  Loader2,
  Monitor,
  RefreshCw,
  RotateCcw,
  Smartphone,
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

interface OnlineCvHistoryPanelProps {
  onlineCvId: string;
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

export function OnlineCvHistoryPanel({
  onlineCvId,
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
  const [restoringId, setRestoringId] = useState<string | null>(null);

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
    void load();
  }, [load]);

  useEffect(() => {
    if (!previewRev) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewRev(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewRev]);

  const handleRestore = async (rev: PortfolioRevisionDetailRecord) => {
    setRestoringId(rev.id);
    try {
      const result = await onRollback(onlineCvId, rev.id);
      onRestored(result);
      setPreviewRev(null);
      if (result.slugConflict) {
        onNotify?.(
          `Version restaurée (le lien « ${result.requestedSlug} » étant pris, le lien actuel a été conservé).`,
          'info'
        );
      } else {
        onNotify?.('Version restaurée avec succès.', 'success');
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

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
          <History size={14} className="text-[#0057B8]" />
          <span>Historique & restauration</span>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          aria-label="Actualiser l’historique"
          className="h-6 w-6 rounded-md bg-[#F4F8FC] hover:bg-[#EAF2F8] text-[#5B7083] flex items-center justify-center cursor-pointer"
        >
          <RefreshCw size={11} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <p className="text-[11px] text-[#5B7083] leading-relaxed">
        Prévisualisez n’importe quelle ancienne version (modifiée ici ou via MCP) et restaurez-la en 1 clic.
      </p>

      {loading && revisions.length === 0 ? (
        <div className="py-10 flex flex-col items-center gap-2 text-xs text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#0057B8]" />
          <span>Chargement de l’historique…</span>
        </div>
      ) : error ? (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
          {error}
        </div>
      ) : revisions.length === 0 ? (
        <div className="p-5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center space-y-1.5">
          <History size={20} className="mx-auto text-[#94A3B8]" />
          <div className="text-xs font-bold text-[#0B1F33]">Aucune version enregistrée</div>
          <p className="text-[11px] text-[#5B7083]">
            Chaque enregistrement ou modification MCP crée automatiquement un point de restauration ici.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {revisions.map((rev) => {
            const themeId = resolvePortfolioTheme(rev.previousSnapshot);
            const themeLabel =
              PORTFOLIO_TEMPLATES.find((t) => t.id === themeId)?.name || themeId;
            const busy = restoringId === rev.id;
            return (
              <li
                key={rev.id}
                className="p-2.5 rounded-xl border border-[#DCE7F0] bg-white space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[11.5px] font-bold text-[#0B1F33] leading-snug">
                      {rev.summary}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#64748B]">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold ${
                          rev.isMcp
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-[#EAF2F8] text-[#0057B8]'
                        }`}
                      >
                        {rev.isMcp ? <Bot size={10} /> : <User size={10} />}
                        {rev.isMcp ? 'MCP' : 'Tableau de bord'}
                      </span>
                      <span>· {themeLabel}</span>
                      <span>
                        · {Number.isNaN(new Date(rev.createdAt).getTime())
                          ? '—'
                          : new Date(rev.createdAt).toLocaleString('fr-FR', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewRev(rev)}
                    className="flex-1 h-7 px-2.5 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Eye size={12} />
                    <span>Aperçu</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRestore(rev)}
                    className="flex-1 h-7 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <RotateCcw size={12} />
                    )}
                    <span>Restaurer</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Visual Snapshot Preview Modal */}
      {previewRev && (
        <div
          onClick={() => setPreviewRev(null)}
          className="fixed inset-0 z-50 bg-[#0B1F33]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu d’une ancienne version"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl h-[90vh] bg-white rounded-2xl shadow-2xl border border-[#DCE7F0] flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#DCE7F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0B1F33] truncate">
                  Aperçu : {previewRev.summary}
                </div>
                <div className="text-[10.5px] text-[#5B7083]">
                  Slug : <span className="font-mono">{previewRev.previousMeta.slug}</span> ·{' '}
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
                        ? 'bg-[#0057B8] text-white'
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
                        ? 'bg-[#0057B8] text-white'
                        : 'text-[#5B7083]'
                    }`}
                  >
                    <Smartphone size={12} />
                    <span className="hidden sm:inline">Mobile</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={restoringId === previewRev.id}
                  onClick={() => void handleRestore(previewRev)}
                  className="h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {restoringId === previewRev.id ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <RotateCcw size={13} />
                  )}
                  <span>Restaurer cette version</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewRev(null)}
                  aria-label="Fermer l’aperçu"
                  className="h-8 w-8 rounded-lg border border-[#DCE7F0] bg-white hover:bg-slate-100 text-[#0B1F33] flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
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
