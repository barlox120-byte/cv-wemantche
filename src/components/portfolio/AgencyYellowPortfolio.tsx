import React from 'react';
import { ArrowRight } from 'lucide-react';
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

export function AgencyYellowPortfolio({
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
  const containerClass = getContainerClass('agency-yellow');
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
        variant="agency-yellow"
        hero={hero}
        orderedSections={orderedSections}
        onScrollTo={scrollToPortfolioId}
      />

      {/* Bold Split Studio Hero */}
      <section
        id="pf-hero"
        className={containerClass}
        style={{ paddingBlock: 'var(--pf-section-py)' }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              {hero.badgeLabel && (
                <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--pf-muted)' }}>
                  {hero.badgeLabel}
                </p>
              )}
              <h1
                className="text-4xl sm:text-5xl lg:text-[62px] font-bold tracking-tight leading-[1.04]"
                style={{
                  fontFamily: 'var(--pf-font-display)',
                  color: 'var(--pf-text)',
                  textWrap: 'balance',
                }}
              >
                {hero.headline}
              </h1>
              {hero.subheadline && (
                <p className="text-base sm:text-lg leading-relaxed max-w-xl" style={{ color: 'var(--pf-muted)' }}>
                  {hero.subheadline}
                </p>
              )}
            </div>

            <div className="space-y-5">
              {hero.quoteText && (
                <blockquote
                  className="text-sm sm:text-base italic max-w-lg pl-4"
                  style={{
                    borderLeft: '3px solid var(--pf-accent)',
                    color: 'var(--pf-text)',
                    fontFamily: 'var(--pf-font-display)',
                  }}
                >
                  « {hero.quoteText} »
                </blockquote>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => scrollToPortfolioId(primaryTargetId)}
                  className="h-11 px-6 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  <span>{hero.ctaPrimaryLabel}</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToPortfolioId('pf-contact')}
                  className="h-11 px-5 text-sm font-semibold cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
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
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <div
              className="w-full h-full min-h-[360px] overflow-hidden relative flex items-center justify-center"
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
                  className="text-6xl font-bold"
                  style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                >
                  {hero.initials}
                </span>
              )}
              {hero.availabilityText && (
                <div
                  className="absolute bottom-4 left-4 right-4 px-4 py-2.5 text-xs font-semibold flex items-center gap-2 backdrop-blur-sm"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--pf-bg) 88%, transparent)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius-sm)',
                    color: 'var(--pf-text)',
                  }}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--pf-accent)' }} />
                  <span className="truncate">{hero.availabilityText}</span>
                </div>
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
      </section>

      <UnifiedPortfolioSections
        variant="agency-yellow"
        orderedSections={orderedSections}
        doc={doc}
        data={data}
        hero={hero}
        tokens={tokens}
        showContact={showContact}
        editMode={editMode}
        onSelectSection={onSelectSection}
      />

      <UnifiedPortfolioContactFooter variant="agency-yellow" hero={hero} contact={contact} />
    </div>
  );
}
