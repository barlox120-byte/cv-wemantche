import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  FileWarning,
  Loader2,
} from 'lucide-react';
import { PortfolioThemeId, PublicOnlineCVPayload } from '../../types/wemantche';
import { apiUrl, parseApiJson } from '../../utils/api';
import { getPortfolioTemplateMeta, resolvePortfolioTheme } from '../../data/portfolioTemplates';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { ClassicA4ProjectsShowcase } from '../portfolio/sharedPortfolio';
import { CVRenderer } from '../renderers/CVRenderer';
import { resolveThemeTokens } from '../../utils/portfolioSchema';
import { resolvePortfolioFavicon } from '../../data/portfolioFavicons';

interface PublicCVViewProps {
  slug: string;
}

export function PublicCVView({ slug }: PublicCVViewProps) {
  const [payload, setPayload] = useState<PublicOnlineCVPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTheme, setActiveTheme] = useState<PortfolioThemeId>('agency-yellow');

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
      className="min-h-screen flex flex-col"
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
          />
        ) : (
          <div className="py-6 sm:py-10 px-2 sm:px-6 overflow-x-auto flex flex-col items-center">
            <div className="mx-auto w-fit">
              <div className="shadow-xl shadow-[#0B1F33]/8 rounded-sm bg-white">
                <CVRenderer doc={payload.snapshot} />
              </div>
            </div>
            <ClassicA4ProjectsShowcase
              doc={payload.snapshot}
              showContact={payload.showContact}
            />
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
