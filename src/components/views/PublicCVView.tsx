import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  FileWarning,
  Loader2,
  Mail,
  Share2,
} from 'lucide-react';
import { OnlineCvEventType, PortfolioThemeId, PublicOnlineCVPayload } from '../../types/wemantche';
import { apiUrl, parseApiJson } from '../../utils/api';
import { getPortfolioTemplateMeta, resolvePortfolioTheme } from '../../data/portfolioTemplates';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { ClassicA4ProjectsShowcase } from '../portfolio/sharedPortfolio';
import { OnlineCvContactForm } from '../portfolio/OnlineCvContactForm';
import { CVRenderer } from '../renderers/CVRenderer';
import { resolveThemeTokens } from '../../utils/portfolioSchema';
import { resolvePortfolioFavicon } from '../../data/portfolioFavicons';
import { exportContainersToPdf, sanitizePdfFilename } from '../../utils/pdfExport';

interface PublicCVViewProps {
  slug: string;
}

export function PublicCVView({ slug }: PublicCVViewProps) {
  const [payload, setPayload] = useState<PublicOnlineCVPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTheme, setActiveTheme] = useState<PortfolioThemeId>('agency-yellow');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [sharedCopied, setSharedCopied] = useState(false);
  const pdfCaptureRef = useRef<HTMLDivElement | null>(null);

  const trafficSource = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('src') ||
      params.get('utm_source') ||
      params.get('ref') ||
      'direct'
    ).trim();
  }, []);

  const trackEvent = useCallback(
    (eventType: OnlineCvEventType, targetLabel?: string) => {
      if (!slug) return;
      void fetch(apiUrl(`/api/public/cv/${encodeURIComponent(slug)}/event`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType, targetLabel, source: trafficSource }),
        keepalive: true,
      }).catch(() => {});
    },
    [slug, trafficSource]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const qs =
          trafficSource && trafficSource !== 'direct'
            ? `?src=${encodeURIComponent(trafficSource)}`
            : '';
        const res = await fetch(apiUrl(`/api/public/cv/${encodeURIComponent(slug)}${qs}`));
        const data = await parseApiJson<PublicOnlineCVPayload>(
          res,
          'Ce portfolio en ligne est introuvable ou a été rendu privé.'
        );
        if (!cancelled) {
          setPayload(data);
          const resolved = resolvePortfolioTheme(data.snapshot);
          setActiveTheme(resolved);
          if (data.snapshot?.personal?.fullName) {
            document.title = `${data.snapshot.personal.fullName} — Portfolio`;
          } else if (data.title) {
            document.title = `${data.title} — Portfolio`;
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const raw = err instanceof Error ? err.message : '';
          const isInternal = /postgres|database|sql|econn|non configur|serveur api|r[ée]ponse html|vite_api_base_url|server\.ts|http\s*(?:429|502|503|504)/i.test(raw);
          setError(
            raw && !isInternal
              ? raw
              : 'Ce portfolio en ligne est momentanément indisponible ou a été rendu privé.'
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

  useEffect(() => {
    const resolved = resolvePortfolioFavicon(payload?.snapshot?.portfolioData?.favicon);
    const existingIcon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const originalHref = existingIcon?.getAttribute('href') || '/images/wemantche-logo.jpg';
    const originalType = existingIcon?.getAttribute('type') || 'image/jpeg';

    const existingApple = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    const originalAppleHref = existingApple?.getAttribute('href') || null;
    let createdApple: HTMLLinkElement | null = null;
    let createdIcon: HTMLLinkElement | null = null;

    if (resolved) {
      const iconEl = existingIcon || (() => {
        createdIcon = document.createElement('link');
        createdIcon.rel = 'icon';
        document.head.appendChild(createdIcon);
        return createdIcon;
      })();
      iconEl.setAttribute('href', resolved.href);
      iconEl.setAttribute('type', resolved.type);

      const appleEl = existingApple || (() => {
        createdApple = document.createElement('link');
        createdApple.rel = 'apple-touch-icon';
        document.head.appendChild(createdApple);
        return createdApple;
      })();
      appleEl.setAttribute('href', resolved.href);
    } else if (existingIcon) {
      existingIcon.setAttribute('href', originalHref);
      existingIcon.setAttribute('type', originalType);
    }

    return () => {
      if (createdIcon) {
        createdIcon.remove();
      } else if (existingIcon) {
        existingIcon.setAttribute('href', originalHref);
        existingIcon.setAttribute('type', originalType);
      }
      if (createdApple) {
        createdApple.remove();
      } else if (existingApple && originalAppleHref !== null) {
        existingApple.setAttribute('href', originalAppleHref);
      }
    };
  }, [payload?.snapshot?.portfolioData?.favicon]);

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
  const isPortfolioView = activeTheme !== 'classic-a4';
  const tokens = resolveThemeTokens(activeTheme, payload.snapshot.portfolioData?.style);
  const isDarkChrome = isPortfolioView ? tokens.isDark : themeMeta.isDark;

  return (
    <div
      className="min-h-screen w-full overflow-x-clip flex flex-col"
      style={
        isPortfolioView
          ? { backgroundColor: tokens.bg, color: tokens.text }
          : { backgroundColor: '#EFF4FA', color: '#0B1F33' }
      }
    >
      {/* Screen view: Interactive Portfolio or A4 Preview */}
      <main className="flex-1 print:hidden">
        {isPortfolioView ? (
          <PortfolioRenderer
            doc={payload.snapshot}
            themeId={activeTheme}
            showContact={payload.showContact}
            publicSlug={payload.slug}
            trafficSource={trafficSource}
            onTrackEvent={trackEvent}
          />
        ) : (
          <div className="py-4 sm:py-10 px-2.5 sm:px-6 flex flex-col items-center gap-4 sm:gap-6">
            <div className="w-full max-w-[210mm] mx-auto">
              <div className="shadow-xl shadow-[#0B1F33]/8 rounded-sm bg-white overflow-hidden">
                <CVRenderer doc={payload.snapshot} />
              </div>
            </div>
            <ClassicA4ProjectsShowcase
              doc={payload.snapshot}
              showContact={payload.showContact}
              onTrackEvent={trackEvent}
            />
            {payload.showContact && (
              <section
                id="pf-contact"
                className="no-print w-full max-w-[210mm] mx-auto bg-white rounded-xl border border-[#DCE7F0] p-4 sm:p-7 space-y-4 shadow-md shadow-[#0B1F33]/5"
              >
                <div className="flex items-center gap-2 text-[#0B1F33]">
                  <Mail size={16} className="text-[#0057B8]" />
                  <h2 className="text-base font-bold">Envoyer un message</h2>
                </div>
                <OnlineCvContactForm
                  slug={payload.slug}
                  source={trafficSource}
                  surface="classic"
                  onTrackEvent={trackEvent}
                />
              </section>
            )}
          </div>
        )}
      </main>

      <div className="no-print fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2">
        {pdfError && (
          <div
            role="alert"
            className="max-w-[260px] px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-medium shadow-md"
          >
            {pdfError}
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const url = window.location.href;
              const title = payload.snapshot.personal.fullName
                ? `${payload.snapshot.personal.fullName} — CV en ligne`
                : payload.title || 'CV en ligne';
              try {
                if (navigator.share) {
                  await navigator.share({ title, url });
                  return;
                }
              } catch {
                // User cancelled share sheet; ignore silently
                return;
              }
              try {
                await navigator.clipboard.writeText(url);
                setSharedCopied(true);
                window.setTimeout(() => setSharedCopied(false), 2000);
              } catch {
                setPdfError('Copie du lien impossible depuis ce navigateur.');
                window.setTimeout(() => setPdfError(null), 3000);
              }
            }}
            aria-label="Partager ce CV en ligne"
            className="h-10 px-3 sm:px-3.5 rounded-full bg-white hover:bg-[#F4F8FF] border border-[#DCE7F0] text-[#0B1F33] text-xs font-semibold shadow-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {sharedCopied ? <Check size={14} className="text-emerald-600" /> : <Share2 size={14} className="text-[#0057B8]" />}
            <span className="hidden sm:inline">{sharedCopied ? 'Lien copié' : 'Partager'}</span>
          </button>

          {payload.allowPdfDownload && (
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={async () => {
                if (downloadingPdf) return;
                setPdfError(null);
                setDownloadingPdf(true);
                trackEvent('pdf_download', payload.title || 'CV PDF');
                try {
                  await exportContainersToPdf([pdfCaptureRef.current], {
                    filename: sanitizePdfFilename(
                      `CV-${payload.snapshot.personal.fullName || payload.title || slug}`,
                      'CV-Wemantche'
                    ),
                  });
                } catch (err) {
                  console.error('Public CV PDF export failed:', err);
                  setPdfError('La génération du PDF a échoué. Réessayez dans un instant.');
                  window.setTimeout(() => setPdfError(null), 4000);
                } finally {
                  setDownloadingPdf(false);
                }
              }}
              className="h-10 px-3 sm:px-4 rounded-full bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-65 text-white text-xs font-semibold shadow-lg inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer transition-colors"
            >
              {downloadingPdf ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              <span className="sm:hidden">{downloadingPdf ? 'PDF…' : 'PDF'}</span>
              <span className="hidden sm:inline">{downloadingPdf ? 'Génération PDF…' : 'Télécharger PDF'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Off-screen A4 capture host for instant PDF downloads */}
      <div
        ref={pdfCaptureRef}
        aria-hidden="true"
        className="pointer-events-none bg-white"
        style={{ position: 'fixed', left: '-12000px', top: 0, width: '495px', zIndex: -1 }}
      >
        <CVRenderer doc={payload.snapshot} />
      </div>

      <footer
        className={`no-print px-4 py-5 sm:py-6 text-center text-[11px] border-t ${
          isDarkChrome
            ? 'border-white/10 text-slate-400 bg-[#080C14]'
            : 'border-[#DCE7F0] text-[#64748B] bg-white'
        }`}
      >
        Portfolio propulsé par Wemantche CV • Mis à jour le{' '}
        {new Date(payload.updatedAt).toLocaleDateString('fr-FR')}
      </footer>
    </div>
  );
}
