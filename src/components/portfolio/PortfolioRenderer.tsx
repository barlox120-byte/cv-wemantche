import React, { useEffect, useMemo, useState } from 'react';
import { CVDocument, PortfolioThemeId } from '../../types/wemantche';
import { resolvePortfolioTheme } from '../../data/portfolioTemplates';
import { normalizePortfolioData } from '../../utils/portfolioHelpers';
import {
  getCustomSections,
  resolveThemeTokens,
} from '../../utils/portfolioSchema';
import { AgencyYellowPortfolio } from './AgencyYellowPortfolio';
import { DesignerAmberPortfolio } from './DesignerAmberPortfolio';
import { DevMinimalPortfolio } from './DevMinimalPortfolio';
import { UiUxSunnyPortfolio } from './UiUxSunnyPortfolio';
import { DynamicSectionsBlock, PortfolioAmbientLayer } from './DynamicSectionsBlock';

interface PortfolioRendererProps {
  doc: CVDocument;
  themeId?: PortfolioThemeId;
  showContact?: boolean;
  editMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
  onUploadHeroFile?: (file: File) => void;
  heroUploading?: boolean;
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
  onSelectSection,
  onUploadHeroFile,
  heroUploading = false,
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

  const extraSections = useMemo(
    () => getCustomSections(data.sections || []),
    [data.sections]
  );

  const extraSectionsNode =
    extraSections.length > 0 ? (
      <DynamicSectionsBlock
        sections={extraSections}
        data={data}
        editMode={editMode}
        onSelectSection={onSelectSection}
        containerClassName={
          resolvedTheme === 'dev-minimal'
            ? 'max-w-5xl mx-auto px-5 sm:px-8'
            : 'max-w-6xl mx-auto px-5 sm:px-8'
        }
      />
    ) : null;

  const content = (() => {
    switch (resolvedTheme) {
      case 'designer-amber':
        return (
          <DesignerAmberPortfolio
            doc={doc}
            data={data}
            showContact={showContact}
            tokens={tokens}
            editMode={editMode}
            onSelectSection={onSelectSection}
            onUploadHeroFile={onUploadHeroFile}
            heroUploading={heroUploading}
            extraSectionsSlot={extraSectionsNode}
          />
        );
      case 'dev-minimal':
        return (
          <DevMinimalPortfolio
            doc={doc}
            data={data}
            showContact={showContact}
            tokens={tokens}
            editMode={editMode}
            onSelectSection={onSelectSection}
            onUploadHeroFile={onUploadHeroFile}
            heroUploading={heroUploading}
            extraSectionsSlot={extraSectionsNode}
          />
        );
      case 'uiux-sunny':
        return (
          <UiUxSunnyPortfolio
            doc={doc}
            data={data}
            showContact={showContact}
            tokens={tokens}
            editMode={editMode}
            onSelectSection={onSelectSection}
            onUploadHeroFile={onUploadHeroFile}
            heroUploading={heroUploading}
            extraSectionsSlot={extraSectionsNode}
          />
        );
      case 'agency-yellow':
      default:
        return (
          <AgencyYellowPortfolio
            doc={doc}
            data={data}
            showContact={showContact}
            tokens={tokens}
            editMode={editMode}
            onSelectSection={onSelectSection}
            onUploadHeroFile={onUploadHeroFile}
            heroUploading={heroUploading}
            extraSectionsSlot={extraSectionsNode}
          />
        );
    }
  })();

  const motion = data.motion;

  return (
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
      <div className="relative z-10">{content}</div>
    </div>
  );
}
