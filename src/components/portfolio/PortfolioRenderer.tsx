import React, { useMemo } from 'react';
import { CVDocument, PortfolioThemeId } from '../../types/wemantche';
import { resolvePortfolioTheme } from '../../data/portfolioTemplates';
import { normalizePortfolioData } from '../../utils/portfolioHelpers';
import { AgencyYellowPortfolio } from './AgencyYellowPortfolio';
import { DesignerAmberPortfolio } from './DesignerAmberPortfolio';
import { DevMinimalPortfolio } from './DevMinimalPortfolio';
import { UiUxSunnyPortfolio } from './UiUxSunnyPortfolio';

interface PortfolioRendererProps {
  doc: CVDocument;
  themeId?: PortfolioThemeId;
  showContact?: boolean;
}

export function PortfolioRenderer({
  doc,
  themeId,
  showContact = true,
}: PortfolioRendererProps) {
  const resolvedTheme = resolvePortfolioTheme(themeId || doc.portfolioTheme);
  const data = useMemo(
    () => normalizePortfolioData(doc, resolvedTheme),
    [doc, resolvedTheme]
  );

  switch (resolvedTheme) {
    case 'designer-amber':
      return <DesignerAmberPortfolio doc={doc} data={data} showContact={showContact} />;
    case 'dev-minimal':
      return <DevMinimalPortfolio doc={doc} data={data} showContact={showContact} />;
    case 'uiux-sunny':
      return <UiUxSunnyPortfolio doc={doc} data={data} showContact={showContact} />;
    case 'agency-yellow':
    default:
      return <AgencyYellowPortfolio doc={doc} data={data} showContact={showContact} />;
  }
}
