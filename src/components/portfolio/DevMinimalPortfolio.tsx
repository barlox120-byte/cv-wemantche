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

export function DevMinimalPortfolio({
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
  const containerClass = getContainerClass('dev-minimal');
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
        variant="dev-minimal"
        hero={hero}
        orderedSections={orderedSections}
        onScrollTo={scrollToPortfolioId}
      />

      {/* Crisp Paper-Minimalist Hero */}
      <section
        id="pf-hero"
        className={`${containerClass} grid grid-cols-1 md:grid-cols-12 gap-8 items-center`}
        style={{ paddingBlock: 'var(--pf-section-py)' }}
      >
        <div className="md:col-span-8 space-y-5 order-2 md:order-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
            {hero.badgeLabel && <span>{hero.badgeLabel}</span>}
            {hero.availabilityText && (
              <span style={{ color: 'var(--pf-accent)' }}>· {hero.availabilityText}</span>
            )}
          </div>
          <h1
            className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]"
            style={{
              fontFamily: 'var(--pf-font-display)',
              color: 'var(--pf-text)',
              textWrap: 'balance',
            }}
          >
            {hero.headline}
          </h1>
          {hero.subheadline && (
            <p className="text-base leading-relaxed max-w-xl" style={{ color: 'var(--pf-muted)' }}>
              {hero.subheadline}
            </p>
          )}
          {hero.quoteText && (
            <p className="text-xs sm:text-sm font-mono max-w-xl" style={{ color: 'var(--pf-muted)' }}>
              // {hero.quoteText}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => scrollToPortfolioId(primaryTargetId)}
              className="h-10 px-5 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--pf-accent)',
                color: 'var(--pf-accent-fg)',
                borderRadius: 'var(--pf-radius-sm)',
              }}
            >
              {hero.ctaPrimaryLabel}
            </button>
            <button
              type="button"
              onClick={() => scrollToPortfolioId('pf-contact')}
              className="h-10 px-5 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
              style={{
                border: '1px solid var(--pf-border)',
                color: 'var(--pf-text)',
                borderRadius: 'var(--pf-radius-sm)',
              }}
            >
              {hero.ctaSecondaryLabel}
            </button>
          </div>
        </div>

        <div className="md:col-span-4 flex md:justify-end order-1 md:order-2">
          <div
            className="w-36 h-36 sm:w-44 sm:h-44 overflow-hidden flex items-center justify-center shrink-0 relative"
            style={{
              borderRadius: 'var(--pf-radius)',
              backgroundColor: 'var(--pf-surface)',
              border: '1px solid var(--pf-border)',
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
                className="text-4xl font-bold"
                style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
              >
                {hero.initials}
              </span>
            )}
            <HeroPhotoUploadOverlay
              editMode={editMode}
              hasPhoto={Boolean(hero.heroImg)}
              uploading={heroUploading}
              compact
              onUploadHeroFile={onUploadHeroFile}
            />
          </div>
        </div>
      </section>

      <UnifiedPortfolioSections
        variant="dev-minimal"
        orderedSections={orderedSections}
        doc={doc}
        data={data}
        hero={hero}
        tokens={tokens}
        showContact={showContact}
        editMode={editMode}
        onSelectSection={onSelectSection}
      />

      <UnifiedPortfolioContactFooter variant="dev-minimal" hero={hero} contact={contact} />
    </div>
  );
}
