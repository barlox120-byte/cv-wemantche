import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  FileWarning,
  Globe,
  LayoutGrid,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { PortfolioThemeId, PublicOnlineCVPayload } from '../../types/wemantche';
import { apiUrl, parseApiJson } from '../../utils/api';
import { getPortfolioTemplateMeta, resolvePortfolioTheme } from '../../data/portfolioTemplates';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { CVRenderer } from '../renderers/CVRenderer';

interface PublicCVViewProps {
  slug: string;
}

export function PublicCVView({ slug }: PublicCVViewProps) {
  const [payload, setPayload] = useState<PublicOnlineCVPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'portfolio' | 'a4'>('portfolio');
  const [activeTheme, setActiveTheme] = useState<PortfolioThemeId>('editorial-navy');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const res = await fetch(apiUrl(`/api/public/cv/${encodeURIComponent(slug)}`));
        const data = await parseApiJson<PublicOnlineCVPayload>(
          res,
          'Ce portfolio en ligne est introuvable ou a été rendu privé.'
        );
        if (!cancelled) {
          setPayload(data);
          const resolved = resolvePortfolioTheme(data.snapshot);
          setActiveTheme(resolved);
          setViewMode(resolved === 'classic-a4' ? 'a4' : 'portfolio');
          if (data.snapshot?.personal?.fullName) {
            document.title = `${data.snapshot.personal.fullName} — Portfolio`;
          } else if (data.title) {
            document.title = `${data.title} — Portfolio`;
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Ce portfolio en ligne est introuvable ou a été rendu privé.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?cv=${encodeURIComponent(slug)}`
      : `/?cv=${encodeURIComponent(slug)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F8FF] flex flex-col items-center justify-center gap-3 px-4">
        <Loader2 size={28} className="text-[#0057B8] animate-spin" />
        <p className="text-sm font-medium text-[#5B7083]">Chargement du portfolio…</p>
      </div>
    );
  }

  if (error || !payload?.snapshot) {
    return (
      <div className="min-h-screen bg-[#F4F8FF] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#DCE7F0] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center mx-auto">
            <FileWarning size={24} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[#0B1F33]">Portfolio indisponible</h1>
            <p className="text-xs text-[#5B7083] leading-relaxed">
              {error || 'Ce lien n’est plus actif ou son propriétaire l’a rendu privé.'}
            </p>
          </div>
          <a
            href="/"
            className="h-9 px-4 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Retour à l’accueil</span>
          </a>
        </div>
      </div>
    );
  }

  const themeMeta = getPortfolioTemplateMeta(activeTheme);
  const isDarkChrome = viewMode === 'portfolio' && themeMeta.isDark;
  const candidateName = payload.snapshot.personal?.fullName || payload.title;
  const candidateTitle = payload.snapshot.personal?.title || '';
  const hasPortfolioMode = activeTheme !== 'classic-a4';

  return (
    <div
      className={`min-h-screen flex flex-col ${
        isDarkChrome ? 'bg-[#080C14] text-slate-100' : 'bg-[#EFF4FA] text-[#0B1F33]'
      }`}
    >
      {/* Top Action Bar (hidden when printing PDF) */}
      <header
        className={`no-print sticky top-0 z-30 backdrop-blur border-b ${
          isDarkChrome
            ? 'bg-[#080C14]/90 border-white/10'
            : 'bg-white/95 border-[#DCE7F0]'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isDarkChrome ? 'bg-white/10 text-sky-400' : 'bg-[#EAF2F8] text-[#0057B8]'
              }`}
            >
              <Globe size={18} />
            </div>
            <div className="min-w-0">
              <div
                className={`text-sm font-bold truncate ${
                  isDarkChrome ? 'text-white' : 'text-[#0B1F33]'
                }`}
              >
                {candidateName}
              </div>
              <div
                className={`flex items-center gap-2 text-[11px] ${
                  isDarkChrome ? 'text-slate-400' : 'text-[#5B7083]'
                }`}
              >
                {candidateTitle && (
                  <span className="truncate max-w-[160px] sm:max-w-[260px]">
                    {candidateTitle}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 font-mono tabular-nums shrink-0 ${
                    isDarkChrome ? 'text-sky-400' : 'text-[#0057B8]'
                  }`}
                >
                  <Eye size={12} />
                  {payload.viewsCount} vue{payload.viewsCount > 1 ? 's' : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasPortfolioMode && (
              <div
                className={`hidden sm:inline-flex items-center p-0.5 rounded-lg border ${
                  isDarkChrome
                    ? 'bg-white/5 border-white/10'
                    : 'bg-[#F4F8FC] border-[#DCE7F0]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setViewMode('portfolio')}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    viewMode === 'portfolio'
                      ? isDarkChrome
                        ? 'bg-white/15 text-white'
                        : 'bg-white text-[#0B1F33] shadow-2xs'
                      : isDarkChrome
                        ? 'text-slate-400 hover:text-white'
                        : 'text-[#5B7083] hover:text-[#0B1F33]'
                  }`}
                >
                  <LayoutGrid size={12} />
                  <span>Portfolio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('a4')}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    viewMode === 'a4'
                      ? isDarkChrome
                        ? 'bg-white/15 text-white'
                        : 'bg-white text-[#0B1F33] shadow-2xs'
                      : isDarkChrome
                        ? 'text-slate-400 hover:text-white'
                        : 'text-[#5B7083] hover:text-[#0B1F33]'
                  }`}
                >
                  <FileText size={12} />
                  <span>CV A4</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isDarkChrome
                  ? 'border-white/15 bg-white/5 hover:bg-white/10 text-white'
                  : 'border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33]'
              }`}
            >
              {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              <span className="hidden md:inline">{copied ? 'Copié' : 'Copier le lien'}</span>
            </button>

            {payload.allowPdfDownload && (
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-3.5 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download size={14} />
                <span className="hidden sm:inline">PDF A4</span>
              </button>
            )}

            <a
              href="/"
              className={`hidden lg:inline-flex h-9 px-3 rounded-lg text-xs font-semibold items-center gap-1.5 transition-colors ${
                isDarkChrome
                  ? 'bg-white/10 hover:bg-white/15 text-sky-300'
                  : 'bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8]'
              }`}
            >
              <Sparkles size={14} />
              <span>Créer mon portfolio</span>
            </a>
          </div>
        </div>
      </header>

      {/* Screen view: Interactive Portfolio or A4 Preview */}
      <main className="flex-1 print:hidden">
        {viewMode === 'portfolio' && activeTheme !== 'classic-a4' ? (
          <PortfolioRenderer
            doc={payload.snapshot}
            themeId={activeTheme}
            showContact={payload.showContact}
          />
        ) : (
          <div className="py-6 sm:py-10 px-2 sm:px-6 overflow-x-auto">
            <div className="mx-auto w-fit">
              <div className="shadow-xl shadow-[#0B1F33]/8 rounded-sm bg-white">
                <CVRenderer doc={payload.snapshot} />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Print view: Always produces a clean A4 PDF */}
      <div className="hidden print:block bg-white">
        <CVRenderer doc={payload.snapshot} />
      </div>

      <footer
        className={`no-print py-6 text-center text-[11px] border-t ${
          isDarkChrome
            ? 'border-white/10 text-slate-500 bg-[#080C14]'
            : 'border-[#DCE7F0] text-[#64748B] bg-white'
        }`}
      >
        Portfolio propulsé par Wemantche CV • Mis à jour le{' '}
        {new Date(payload.updatedAt).toLocaleDateString('fr-FR')}
      </footer>
    </div>
  );
}
