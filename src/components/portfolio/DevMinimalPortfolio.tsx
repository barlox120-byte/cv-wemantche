import React from 'react';
import { ArrowRight } from 'lucide-react';
import { findPrimaryScrollTarget } from '../../utils/portfolioUnified';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import {
  DecryptedText,
  MagneticButton,
  PortfolioDotMask,
  PortfolioMarqueeRibbon,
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

  const stackRibbon =
    hero.tickerItems.length > 0
      ? hero.tickerItems
      : doc.skills.slice(0, 10).map((s) => s.name).filter(Boolean);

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

      {/* Swiss Engineering Minimalist Hero */}
      <section
        id="pf-hero"
        className="relative overflow-hidden"
        style={{ paddingBlock: 'clamp(3rem, 5.5vw, 5.25rem)' }}
      >
        <PortfolioDotMask mode="dots" opacity={0.14} />

        <div
          className={`${containerClass} relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center`}
        >
          <div className="md:col-span-8 space-y-6 order-2 md:order-1">
            {(hero.badgeLabel || hero.availabilityText) && (
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tracking-wide"
                style={{ color: 'var(--pf-muted)' }}
              >
                {hero.badgeLabel && <DecryptedText text={hero.badgeLabel} />}
                {hero.badgeLabel && hero.availabilityText && <span aria-hidden="true">·</span>}
                {hero.availabilityText && (
                  <span style={{ color: 'var(--pf-accent)' }}>{hero.availabilityText}</span>
                )}
              </div>
            )}

            <SplitBlurText
              as="h1"
              immediate
              text={hero.headline}
              className="text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.07]"
              style={{
                fontFamily: 'var(--pf-font-display)',
                color: 'var(--pf-text)',
                textWrap: 'balance',
              }}
            />

            {hero.subheadline && (
              <p
                className="text-base sm:text-[17px] leading-relaxed max-w-xl"
                style={{ color: 'var(--pf-muted)' }}
              >
                {hero.subheadline}
              </p>
            )}

            {hero.quoteText && (
              <p
                className="text-sm leading-relaxed max-w-xl italic"
                style={{ color: 'var(--pf-muted)' }}
              >
                « {hero.quoteText} »
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MagneticButton
                type="button"
                onClick={() => scrollToPortfolioId(primaryTargetId)}
                className="h-11 px-6 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent-fg)',
                  borderRadius: 'var(--pf-radius-sm)',
                }}
              >
                <span>{hero.ctaPrimaryLabel}</span>
                <ArrowRight size={14} />
              </MagneticButton>
              <button
                type="button"
                onClick={() => scrollToPortfolioId('pf-contact')}
                className="h-11 px-5 text-xs sm:text-sm font-semibold cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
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
            <TiltedCard maxTiltDeg={5}>
              <div
                className="w-40 h-40 sm:w-48 sm:h-48 overflow-hidden flex items-center justify-center shrink-0 relative"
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
            </TiltedCard>
          </div>
        </div>
      </section>

      {stackRibbon.length > 0 && (
        <div
          style={{
            borderTop: '1px solid var(--pf-border)',
            backgroundColor: 'color-mix(in srgb, var(--pf-surface) 65%, transparent)',
          }}
        >
          <PortfolioMarqueeRibbon
            items={stackRibbon}
            separator="/"
            durationSec={30}
            itemClassName="text-xs font-mono tracking-wide"
          />
        </div>
      )}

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
