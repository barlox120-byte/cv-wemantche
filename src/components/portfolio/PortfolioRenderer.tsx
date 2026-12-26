import React, { useEffect, useMemo, useState } from 'react';
import { CVDocument, OnlineCvEventType, PortfolioThemeId } from '../../types/wemantche';
import { resolvePortfolioTheme } from '../../data/portfolioTemplates';
import { normalizePortfolioData } from '../../utils/portfolioHelpers';
import { resolveThemeTokens } from '../../utils/portfolioSchema';
import { AgencyYellowPortfolio } from './AgencyYellowPortfolio';
import { DesignerAmberPortfolio } from './DesignerAmberPortfolio';
import { DevMinimalPortfolio } from './DevMinimalPortfolio';
import { UiUxSunnyPortfolio } from './UiUxSunnyPortfolio';
import { PortfolioAmbientLayer } from './DynamicSectionsBlock';
import {
  PortfolioBlockEditorBridge,
  PortfolioRuntimeContext,
  UnifiedPortfolioFloatingDock,
  scrollToPortfolioId,
} from './sharedPortfolio';
import { getOrderedRenderableSections } from '../../utils/portfolioUnified';

interface PortfolioRendererProps {
  doc: CVDocument;
  themeId?: PortfolioThemeId;
  showContact?: boolean;
  editMode?: boolean;
  publicSlug?: string;
  trafficSource?: string;
  onTrackEvent?: (type: OnlineCvEventType, label?: string) => void;
  onSelectSection?: (sectionId: string) => void;
  onUploadHeroFile?: (file: File) => void;
  heroUploading?: boolean;
  blockEditor?: PortfolioBlockEditorBridge;
}

function ScrollProgressBar() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      setPct(h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="fixed top-0 inset-x-0 h-[3px] z-50 pointer-events-none" aria-hidden="true">
      <div
        className="h-full transition-[width] duration-100"
        style={{ width: `${pct}%`, backgroundColor: 'var(--pf-accent)' }}
      />
    </div>
  );
}

export function PortfolioRenderer({
  doc,
  themeId,
  showContact = true,
  editMode = false,
  publicSlug,
  trafficSource = 'direct',
  onTrackEvent,
  onSelectSection,
  onUploadHeroFile,
  heroUploading = false,
  blockEditor,
}: PortfolioRendererProps) {
  const resolvedTheme = resolvePortfolioTheme(themeId || doc.portfolioTheme);
  const data = useMemo(
    () => normalizePortfolioData(doc, resolvedTheme),
    [doc, resolvedTheme]
  );

  const tokens = useMemo(
    () => resolveThemeTokens(resolvedTheme, data.style),
    [resolvedTheme, data.style]
  );

  const runtimeValue = useMemo(
    () => ({
      navbar: data.navbar,
      footer: data.footer,
      publicSlug,
      trafficSource,
      editMode,
      showContact,
      onTrackEvent,
      blockEditor,
    }),
    [data.navbar, data.footer, publicSlug, trafficSource, editMode, showContact, onTrackEvent, blockEditor]
  );

  const sharedProps = {
    doc,
    data,
    showContact,
    tokens,
    editMode,
    onSelectSection,
    onUploadHeroFile,
    heroUploading,
  };

  const content = (() => {
    switch (resolvedTheme) {
      case 'designer-amber':
        return <DesignerAmberPortfolio {...sharedProps} />;
      case 'dev-minimal':
        return <DevMinimalPortfolio {...sharedProps} />;
      case 'uiux-sunny':
        return <UiUxSunnyPortfolio {...sharedProps} />;
      case 'agency-yellow':
      default:
        return <AgencyYellowPortfolio {...sharedProps} />;
    }
  })();

  const motion = data.motion;

  const orderedSections = useMemo(
    () => getOrderedRenderableSections(data),
    [data]
  );

  return (
    <PortfolioRuntimeContext.Provider value={runtimeValue}>
      <div
        className="min-h-screen w-full transition-colors duration-200 relative overflow-x-clip"
        style={{
          ...(tokens.cssVars as React.CSSProperties),
          backgroundColor: 'var(--pf-bg)',
          color: 'var(--pf-text)',
          fontFamily: 'var(--pf-font-body)',
        }}
        data-portfolio-theme={resolvedTheme}
        data-portfolio-mode={tokens.isDark ? 'dark' : 'light'}
        data-portfolio-motion={motion?.preset || 'none'}
      >
        {motion?.scrollProgressBar && !editMode && <ScrollProgressBar />}
        {motion?.ambientBackground && motion.ambientBackground !== 'none' && (
          <PortfolioAmbientLayer effect={motion.ambientBackground} />
        )}
        <div
          className="relative z-10"
          onClickCapture={
            blockEditor
              ? (e) => {
                  const target = e.target as HTMLElement | null;
                  if (!target || target.closest('[data-wp-block-id]')) return;
                  if (target.closest('header')) {
                    blockEditor.onSelectBlock('__header__');
                  } else if (target.closest('#pf-hero')) {
                    blockEditor.onSelectBlock('__hero__');
                  }
                }
              : undefined
          }
        >
          {content}
        </div>
        <UnifiedPortfolioFloatingDock
          orderedSections={orderedSections}
          onScrollTo={scrollToPortfolioId}
        />
      </div>
    </PortfolioRuntimeContext.Provider>
  );
}
