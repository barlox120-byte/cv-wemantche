import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  FileWarning,
  Globe,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { PublicOnlineCVPayload } from '../../types/wemantche';
import { apiUrl, parseApiJson } from '../../utils/api';
import { CVRenderer } from '../renderers/CVRenderer';

interface PublicCVViewProps {
  slug: string;
}

export function PublicCVView({ slug }: PublicCVViewProps) {
  const [payload, setPayload] = useState<PublicOnlineCVPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const res = await fetch(apiUrl(`/api/public/cv/${encodeURIComponent(slug)}`));
        const data = await parseApiJson<PublicOnlineCVPayload>(
          res,
          'Ce CV en ligne est introuvable ou a été rendu privé.'
        );
        if (!cancelled) {
          setPayload(data);
          if (data.snapshot?.personal?.fullName) {
            document.title = `${data.snapshot.personal.fullName} — CV en ligne`;
          } else if (data.title) {
            document.title = `${data.title} — CV en ligne`;
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Ce CV en ligne est introuvable ou a été rendu privé.'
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
        <p className="text-sm font-medium text-[#5B7083]">Chargement du CV en ligne…</p>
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
            <h1 className="text-lg font-bold text-[#0B1F33]">CV indisponible</h1>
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

  const candidateName = payload.snapshot.personal?.fullName || payload.title;
  const candidateTitle = payload.snapshot.personal?.title || '';

  return (
    <div className="min-h-screen bg-[#EFF4FA] text-[#0B1F33] flex flex-col">
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#DCE7F0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
              <Globe size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#0B1F33] truncate">{candidateName}</div>
              <div className="flex items-center gap-2 text-[11px] text-[#5B7083]">
                {candidateTitle && <span className="truncate max-w-[200px] sm:max-w-[300px]">{candidateTitle}</span>}
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#0057B8] shrink-0">
                  <Eye size={12} />
                  {payload.viewsCount} vue{payload.viewsCount > 1 ? 's' : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              <span className="hidden sm:inline">{copied ? 'Lien copié' : 'Copier le lien'}</span>
            </button>

            {payload.allowPdfDownload && (
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-3.5 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download size={14} />
                <span className="hidden sm:inline">Télécharger PDF</span>
              </button>
            )}

            <a
              href="/"
              className="hidden md:inline-flex h-9 px-3 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold items-center gap-1.5 transition-colors"
            >
              <Sparkles size={14} />
              <span>Créer mon CV</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 py-6 sm:py-10 px-2 sm:px-6 overflow-x-auto print:p-0 print:bg-white">
        <div className="mx-auto w-fit print:w-auto">
          <div className="shadow-xl shadow-[#0B1F33]/8 rounded-sm print:shadow-none print:rounded-none bg-white">
            <CVRenderer doc={payload.snapshot} />
          </div>
        </div>
      </main>

      <footer className="no-print py-5 text-center text-[11px] text-[#64748B]">
        CV hébergé en ligne • Dernière mise à jour le{' '}
        {new Date(payload.updatedAt).toLocaleDateString('fr-FR')}
      </footer>
    </div>
  );
}
