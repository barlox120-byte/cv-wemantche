import React from 'react';
import { ArrowRight } from 'lucide-react';
import { findPrimaryScrollTarget } from '../../utils/portfolioUnified';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import {
  MagneticButton,
  PortfolioDotMask,
  PortfolioMarqueeRibbon,
  ShinyText,
  SplitBlurText,
  SpotlightCard,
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
        variant="uiux-sunny"
        hero={hero}
        orderedSections={orderedSections}
        onScrollTo={scrollToPortfolioId}
      />

      {/* Contemporary Product Design Showcase Hero */}
      <section
        id="pf-hero"
        className="relative overflow-hidden"
        style={{ paddingBlock: 'clamp(3.25rem, 6vw, 5.75rem)' }}
      >
        <PortfolioDotMask mode="dots" opacity={0.18} />

        <div className={`${containerClass} relative z-10`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center gap-6">
              {(hero.badgeLabel || hero.availabilityText) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
                  {hero.badgeLabel && (
                    <span style={{ color: 'var(--pf-muted)' }}>{hero.badgeLabel}</span>
                  )}
                  {hero.badgeLabel && hero.availabilityText && <span aria-hidden="true">·</span>}
                  {hero.availabilityText && (
                    <ShinyText className="font-semibold" style={{ color: 'var(--pf-accent)' }}>
                      {hero.availabilityText}
                    </ShinyText>
                  )}
                </div>
              )}

              <SplitBlurText
                as="h1"
                immediate
                text={hero.headline}
                className="text-4xl sm:text-5xl lg:text-[56px] font-bold leading-[1.06] tracking-[-0.025em]"
                style={{
                  fontFamily: 'var(--pf-font-display)',
                  color: 'var(--pf-text)',
                  textWrap: 'balance',
                }}
              />

              {hero.subheadline && (
                <p
                  className="text-base sm:text-lg leading-relaxed max-w-lg"
                  style={{ color: 'var(--pf-muted)' }}
                >
                  {hero.subheadline}
                </p>
              )}

              {hero.quoteText && (
                <blockquote
                  className="text-sm sm:text-base italic max-w-lg leading-relaxed"
                  style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                >
                  « {hero.quoteText} »
                </blockquote>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <MagneticButton
                  type="button"
                  onClick={() => scrollToPortfolioId(primaryTargetId)}
                  className="h-12 px-7 text-sm font-semibold rounded-full inline-flex items-center gap-2 cursor-pointer hover:opacity-90 whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                  }}
                >
                  <span>{hero.ctaPrimaryLabel}</span>
                  <ArrowRight size={15} />
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => scrollToPortfolioId('pf-contact')}
                  className="h-12 px-6 text-sm font-semibold rounded-full cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                  style={{
                    border: '1px solid var(--pf-border)',
                    color: 'var(--pf-text)',
                    backgroundColor: 'var(--pf-bg)',
                  }}
                >
                  {hero.ctaSecondaryLabel}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex items-center justify-center">
              <TiltedCard className="w-full" maxTiltDeg={3.5}>
                <SpotlightCard
                  className="w-full p-4 sm:p-5"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--pf-accent) 9%, var(--pf-surface))',
                    borderRadius: 'calc(var(--pf-radius) + 8px)',
                    border: '1px solid var(--pf-border)',
                  }}
                  spotlightOpacity={0.12}
                >
                  <div
                    className="w-full aspect-[4/3] min-h-[300px] overflow-hidden relative flex items-center justify-center"
                    style={{
                      borderRadius: 'var(--pf-radius)',
                      backgroundColor: 'var(--pf-bg)',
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
                      <div className="flex flex-col items-center gap-2 p-8 text-center">
                        <span
                          className="text-6xl font-bold"
                          style={{
                            fontFamily: 'var(--pf-font-display)',
                            color: 'var(--pf-accent)',
                          }}
                        >
                          {hero.initials}
                        </span>
                        <span
                          className="text-xs font-mono uppercase tracking-[0.14em]"
                          style={{ color: 'var(--pf-muted)' }}
                        >
                          {hero.fullName}
                        </span>
                      </div>
                    )}
                    <HeroPhotoUploadOverlay
                      editMode={editMode}
                      hasPhoto={Boolean(hero.heroImg)}
                      uploading={heroUploading}
                      onUploadHeroFile={onUploadHeroFile}
                    />
                  </div>
                  <div
                    className="pt-3.5 px-1 flex items-center justify-between gap-3 text-xs"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    <span className="font-semibold truncate" style={{ color: 'var(--pf-text)' }}>
                      {hero.fullName}
                    </span>
                    <span className="truncate font-mono">
                      {contact.location || hero.badgeLabel || 'Portfolio'}
                    </span>
                  </div>
                </SpotlightCard>
              </TiltedCard>
            </div>
          </div>
        </div>
      </section>

      {ribbonItems.length > 0 && (
        <div
          style={{
            borderTop: '1px solid var(--pf-border)',
            backgroundColor: 'color-mix(in srgb, var(--pf-surface) 75%, transparent)',
          }}
        >
          <PortfolioMarqueeRibbon items={ribbonItems} separator="·" durationSec={30} />
        </div>
      )}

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
