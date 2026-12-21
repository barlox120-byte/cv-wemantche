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

export function DesignerAmberPortfolio({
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
  const containerClass = getContainerClass('designer-amber');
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
        variant="designer-amber"
        hero={hero}
        orderedSections={orderedSections}
        onScrollTo={scrollToPortfolioId}
      />

      {/* Editorial Monograph Hero */}
      <section
        id="pf-hero"
        className={containerClass}
        style={{ paddingBlock: 'var(--pf-section-py)' }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium" style={{ color: 'var(--pf-muted)' }}>
                {hero.badgeLabel && <span>{hero.badgeLabel}</span>}
                {hero.availabilityText && (
                  <span style={{ color: 'var(--pf-accent)' }}>· {hero.availabilityText}</span>
                )}
              </div>
              <h1
                className="text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-tight leading-[1.06]"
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

            <div className="space-y-6">
              {hero.quoteText && (
                <blockquote
                  className="text-sm sm:text-base italic max-w-lg"
                  style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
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
                  className="text-6xl italic font-bold"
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
      </section>

      {/* Quiet Editorial Ribbon */}
      {hero.tickerItems.length > 0 && (
        <div
          className="w-full py-3 overflow-hidden"
          style={{
            borderTop: '1px solid var(--pf-border)',
            backgroundColor: 'var(--pf-surface)',
          }}
        >
          <div className={`${containerClass} flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs font-mono uppercase tracking-[0.14em]`} style={{ color: 'var(--pf-muted)' }}>
            {hero.tickerItems.map((word, idx) => (
              <span key={idx} className="inline-flex items-center gap-8">
                <span>{word}</span>
                {idx < hero.tickerItems.length - 1 && <span style={{ color: 'var(--pf-accent)' }}>◆</span>}
              </span>
            ))}
          </div>
        </div>
      )}

      <UnifiedPortfolioSections
        variant="designer-amber"
        orderedSections={orderedSections}
        doc={doc}
        data={data}
        hero={hero}
        tokens={tokens}
        showContact={showContact}
        editMode={editMode}
        onSelectSection={onSelectSection}
      />

      <UnifiedPortfolioContactFooter variant="designer-amber" hero={hero} contact={contact} />
    </div>
  );
}
