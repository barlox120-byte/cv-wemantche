import React from 'react';
import { ArrowRight } from 'lucide-react';
import { findPrimaryScrollTarget } from '../../utils/portfolioUnified';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import {
  MagneticButton,
  PortfolioMarqueeRibbon,
  ShinyText,
  SplitBlurText,
  TiltedCard,
} from './reactBits';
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

  const ribbonItems =
    hero.tickerItems.length > 0
      ? hero.tickerItems
      : doc.skills.slice(0, 8).map((s) => s.name).filter(Boolean);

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
        style={{ paddingBlock: 'clamp(3.25rem, 6vw, 6rem)' }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-9">
            <div className="space-y-5">
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium tracking-wide"
                style={{ color: 'var(--pf-muted)' }}
              >
                {hero.badgeLabel && <span>{hero.badgeLabel}</span>}
                {hero.badgeLabel && hero.availabilityText && <span aria-hidden="true">·</span>}
                {hero.availabilityText && (
                  <ShinyText style={{ color: 'var(--pf-accent)' }}>
                    {hero.availabilityText}
                  </ShinyText>
                )}
              </div>

              <SplitBlurText
                as="h1"
                immediate
                text={hero.headline}
                className="text-4xl sm:text-5xl lg:text-[60px] font-bold tracking-[-0.025em] leading-[1.06]"
                style={{
                  fontFamily: 'var(--pf-font-display)',
                  color: 'var(--pf-text)',
                  textWrap: 'balance',
                }}
              />

              {hero.subheadline && (
                <p
                  className="text-base sm:text-lg leading-relaxed max-w-xl"
                  style={{ color: 'var(--pf-muted)' }}
                >
                  {hero.subheadline}
                </p>
              )}
            </div>

            <div className="space-y-6 pt-2">
              {hero.quoteText && (
                <blockquote
                  className="text-base sm:text-lg italic max-w-lg leading-relaxed"
                  style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                >
                  « {hero.quoteText} »
                </blockquote>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <MagneticButton
                  type="button"
                  onClick={() => scrollToPortfolioId(primaryTargetId)}
                  className="h-12 px-7 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-90 whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  <span>{hero.ctaPrimaryLabel}</span>
                  <ArrowRight size={15} />
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => scrollToPortfolioId('pf-contact')}
                  className="h-12 px-6 text-sm font-semibold cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                  style={{
                    border: '1px solid var(--pf-border)',
                    color: 'var(--pf-text)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  {hero.ctaSecondaryLabel}
                </button>
              </div>

              {(hero.signatureName || contact.location) && (
                <div
                  className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-2 text-xs"
                  style={{ color: 'var(--pf-muted)' }}
                >
                  {hero.signatureName && (
                    <span
                      className="text-xl italic font-semibold"
                      style={{
                        fontFamily: 'var(--pf-font-display)',
                        color: 'var(--pf-accent)',
                      }}
                    >
                      {hero.signatureName}
                    </span>
                  )}
                  {contact.location && <span className="font-mono">{contact.location}</span>}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <TiltedCard className="w-full h-full flex-1 flex flex-col" maxTiltDeg={3.5}>
              <figure
                className="w-full h-full min-h-[380px] overflow-hidden relative flex flex-col"
                style={{
                  borderRadius: 'var(--pf-radius)',
                  backgroundColor: 'var(--pf-surface)',
                  border: '1px solid var(--pf-border)',
                }}
              >
                <div className="relative flex-1 min-h-[320px] flex items-center justify-center overflow-hidden">
                  {hero.heroImg ? (
                    <img
                      src={hero.heroImg}
                      alt={hero.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span
                      className="text-7xl italic font-bold"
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
                <figcaption
                  className="px-5 py-3 flex items-center justify-between gap-2 text-xs font-mono"
                  style={{
                    borderTop: '1px solid var(--pf-border)',
                    color: 'var(--pf-muted)',
                  }}
                >
                  <span className="truncate" style={{ color: 'var(--pf-text)' }}>
                    {hero.fullName}
                  </span>
                  <span className="tabular-nums shrink-0">{new Date().getFullYear()}</span>
                </figcaption>
              </figure>
            </TiltedCard>
          </div>
        </div>
      </section>

      {ribbonItems.length > 0 && (
        <div
          style={{
            borderTop: '1px solid var(--pf-border)',
            backgroundColor: 'var(--pf-surface)',
          }}
        >
          <PortfolioMarqueeRibbon items={ribbonItems} separator="◆" durationSec={34} />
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
