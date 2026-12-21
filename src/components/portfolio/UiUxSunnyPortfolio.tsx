import React from 'react';
import { findPrimaryScrollTarget } from '../../utils/portfolioUnified';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import {
  buildPortfolioShellData,
  getContainerClass,
  scrollToPortfolioId,
  UnifiedPortfolioContactFooter,
  UnifiedPortfolioHeader,
  UnifiedPortfolioSections,
  UnifiedPortfolioTemplateProps,
} from './sharedPortfolio';

export function UiUxSunnyPortfolio({
  doc,
  data,
  showContact,
  tokens,
  editMode,
  onSelectSection,
  onUploadHeroFile,
  heroUploading,
}: UnifiedPortfolioTemplateProps) {
  const { hero, contact, orderedSections } = buildPortfolioShellData(doc, data, showContact);
  const containerClass = getContainerClass('uiux-sunny');
  const primaryTargetId = findPrimaryScrollTarget(orderedSections, ['projects', 'services', 'about']);

  return (
    <div
      className="min-h-screen overflow-x-clip"
      style={{
        backgroundColor: 'var(--pf-bg)',
        color: 'var(--pf-text)',
        fontFamily: 'var(--pf-font-body)',
      }}
    >
      <UnifiedPortfolioHeader
        variant="uiux-sunny"
        hero={hero}
        orderedSections={orderedSections}
        onScrollTo={scrollToPortfolioId}
      />

      {/* Luminous Framed-Portrait Gallery Hero */}
      <section
        id="pf-hero"
        className={containerClass}
        style={{ paddingBlock: 'var(--pf-section-py)' }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center gap-5">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
              {hero.badgeLabel && (
                <span style={{ color: 'var(--pf-muted)' }}>{hero.badgeLabel}</span>
              )}
              {hero.availabilityText && (
                <span
                  className="px-3 py-1 rounded-full font-semibold"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--pf-accent) 14%, transparent)',
                    color: 'var(--pf-accent)',
                  }}
                >
                  {hero.availabilityText}
                </span>
              )}
            </div>
            <h1
              className="text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight"
              style={{
                fontFamily: 'var(--pf-font-display)',
                color: 'var(--pf-text)',
                textWrap: 'balance',
              }}
            >
              {hero.headline}
            </h1>
            {hero.subheadline && (
              <p className="text-base leading-relaxed max-w-lg" style={{ color: 'var(--pf-muted)' }}>
                {hero.subheadline}
              </p>
            )}
            {hero.quoteText && (
              <blockquote
                className="text-sm italic max-w-lg"
                style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
              >
                « {hero.quoteText} »
              </blockquote>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToPortfolioId(primaryTargetId)}
                className="h-11 px-6 text-sm font-semibold rounded-full cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent-fg)',
                }}
              >
                {hero.ctaPrimaryLabel}
              </button>
              <button
                type="button"
                onClick={() => scrollToPortfolioId('pf-contact')}
                className="h-11 px-5 text-sm font-semibold rounded-full cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                style={{
                  border: '1px solid var(--pf-border)',
                  color: 'var(--pf-text)',
                }}
              >
                {hero.ctaSecondaryLabel}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-center justify-center">
            <div
              className="w-full p-4 sm:p-6"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--pf-accent) 10%, var(--pf-surface))',
                borderRadius: 'calc(var(--pf-radius) + 8px)',
                border: '1px solid var(--pf-border)',
              }}
            >
              <div
                className="w-full aspect-[4/3] min-h-[300px] overflow-hidden relative flex items-center justify-center"
                style={{
                  borderRadius: 'var(--pf-radius)',
                  backgroundColor: 'var(--pf-bg)',
                }}
              >
                {hero.heroImg ? (
                  <img
                    src={hero.heroImg}
                    alt={hero.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span
                    className="text-6xl font-bold"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                  >
                    {hero.initials}
                  </span>
                )}
                <HeroPhotoUploadOverlay
                  editMode={editMode}
                  hasPhoto={Boolean(hero.heroImg)}
                  uploading={heroUploading}
                  onUploadHeroFile={onUploadHeroFile}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <UnifiedPortfolioSections
        variant="uiux-sunny"
        orderedSections={orderedSections}
        doc={doc}
        data={data}
        hero={hero}
        tokens={tokens}
        showContact={showContact}
        editMode={editMode}
        onSelectSection={onSelectSection}
      />

      <UnifiedPortfolioContactFooter variant="uiux-sunny" hero={hero} contact={contact} />
    </div>
  );
}
