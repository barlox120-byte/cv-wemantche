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
        variant="agency-yellow"
        hero={hero}
        orderedSections={orderedSections}
        onScrollTo={scrollToPortfolioId}
      />

      {/* Bold Studio Split Hero */}
      <section
        id="pf-hero"
        className="relative overflow-hidden"
        style={{ paddingBlock: 'clamp(3.25rem, 6.5vw, 6.25rem)' }}
      >
        <PortfolioDotMask mode="grid" opacity={0.14} />

        <div className={`${containerClass} relative z-10`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between gap-9">
              <div className="space-y-6">
                {(hero.badgeLabel || hero.availabilityText) && (
                  <div
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono uppercase tracking-[0.14em]"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    {hero.badgeLabel && <span>{hero.badgeLabel}</span>}
                    {hero.badgeLabel && hero.availabilityText && (
                      <span aria-hidden="true" style={{ color: 'var(--pf-accent)' }}>
                        ·
                      </span>
                    )}
                    {hero.availabilityText && (
                      <ShinyText style={{ color: 'var(--pf-accent)' }}>
                        {hero.availabilityText}
                      </ShinyText>
                    )}
                  </div>
                )}

                <SplitBlurText
                  as="h1"
                  immediate
                  text={hero.headline}
                  className="text-4xl sm:text-5xl lg:text-[64px] font-bold tracking-[-0.03em] leading-[1.03]"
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
                  <p
                    className="text-sm sm:text-base italic max-w-lg leading-relaxed"
                    style={{
                      color: 'var(--pf-text)',
                      fontFamily: 'var(--pf-font-display)',
                    }}
                  >
                    « {hero.quoteText} »
                  </p>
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
                    className="h-12 px-6 text-sm font-semibold cursor-pointer transition-colors hover:opacity-85 whitespace-nowrap"
                    style={{
                      border: '1px solid var(--pf-border)',
                      color: 'var(--pf-text)',
                      backgroundColor: 'color-mix(in srgb, var(--pf-surface) 60%, transparent)',
                      borderRadius: 'var(--pf-radius-sm)',
                    }}
                  >
                    {hero.ctaSecondaryLabel}
                  </button>
                </div>

                {contact.location && (
                  <p
                    className="text-xs font-mono tabular-nums pt-1"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    {contact.location}
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col">
              <TiltedCard className="w-full h-full flex-1 flex flex-col" maxTiltDeg={4}>
                <div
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
                      <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center">
                        <span
                          className="text-7xl font-bold tracking-tight"
                          style={{
                            fontFamily: 'var(--pf-font-display)',
                            color: 'var(--pf-accent)',
                          }}
                        >
                          {hero.initials}
                        </span>
                        <span
                          className="text-xs font-mono uppercase tracking-[0.16em]"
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
                    className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs font-mono"
                    style={{
                      borderTop: '1px solid var(--pf-border)',
                      backgroundColor: 'var(--pf-surface)',
                    }}
                  >
                    <span className="truncate font-semibold" style={{ color: 'var(--pf-text)' }}>
                      {hero.fullName}
                    </span>
                    <span className="truncate" style={{ color: 'var(--pf-muted)' }}>
                      {hero.badgeLabel || 'Portfolio'}
                    </span>
                  </div>
                </div>
              </TiltedCard>
            </div>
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
          <PortfolioMarqueeRibbon items={ribbonItems} separator="◆" durationSec={28} />
        </div>
      )}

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
