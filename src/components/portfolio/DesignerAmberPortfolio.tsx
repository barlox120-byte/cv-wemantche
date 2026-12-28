import React, { useContext } from 'react';
import { ArrowDownRight } from 'lucide-react';
import { findPrimaryScrollTarget } from '../../utils/portfolioUnified';
import { resolveHeroVariant } from '../../data/portfolioHeroes';
import { AdaptivePortfolioHero } from './AdaptivePortfolioHero';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import { InlineEditableText } from './InlineEditableText';
import {
  MagneticButton,
  PortfolioMarqueeRibbon,
  SplitBlurText,
  TiltedCard,
} from './reactBits';
import {
  buildPortfolioShellData,
  getContainerClass,
  PortfolioRuntimeContext,
  scrollToPortfolioId,
  UnifiedPortfolioContactFooter,
  UnifiedPortfolioHeader,
  UnifiedPortfolioSections,
  UnifiedPortfolioTemplateProps,
} from './sharedPortfolio';

/** Render serif headline with refined italic emphasis on final word */
function renderEditorialSerifHeadline(headline: string) {
  const words = (headline || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return headline;
  const lead = words.slice(0, -1).join(' ');
  const last = words[words.length - 1];
  return (
    <>
      {lead}{' '}
      <em className="italic font-normal" style={{ color: 'var(--pf-accent)' }}>
        {last}
      </em>
    </>
  );
}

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
  const { blockEditor } = useContext(PortfolioRuntimeContext);
  const inlineHero = editMode ? blockEditor?.onUpdateHeroField : undefined;
  const containerClass = getContainerClass('designer-amber');
  const primaryTargetId = findPrimaryScrollTarget(orderedSections, ['projects', 'services', 'about']);
  const year = new Date().getFullYear();
  const customHeroVariant = resolveHeroVariant(data.heroVariant);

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

      {/* Editorial Monograph Cover Hero (inspired by Cyprien Mevi) */}
      {customHeroVariant !== 'theme-default' ? (
        <AdaptivePortfolioHero
          variant={customHeroVariant}
          doc={doc}
          data={data}
          hero={hero}
          contact={contact}
          containerClass={containerClass}
          primaryTargetId={primaryTargetId}
          isDark={tokens.isDark}
          editMode={editMode}
          onUploadHeroFile={onUploadHeroFile}
          heroUploading={heroUploading}
        />
      ) : (
      <section id="pf-hero" className={containerClass} style={{ paddingTop: '2.5rem', paddingBottom: 'clamp(3rem, 6vw, 5.5rem)' }}>
        {/* Razor-sharp magazine masthead index line */}
        <div
          className="pb-4 mb-10 sm:mb-14 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono uppercase tracking-[0.16em]"
          style={{ borderBottom: '1px solid var(--pf-border)', color: 'var(--pf-muted)' }}
        >
          <span className="font-semibold" style={{ color: 'var(--pf-text)' }}>
            {hero.fullName}
          </span>
          <span className="hidden sm:inline">
            <InlineEditableText
              as="span"
              editable={Boolean(inlineHero)}
              value={hero.badgeLabel || 'Portfolio sélectionné'}
              placeholder="Badge"
              ariaLabel="Modifier le badge"
              onCommit={inlineHero ? (val) => inlineHero('badgeLabel', val) : undefined}
            />
          </span>
          <span className="tabular-nums">
            {contact.location ? `${contact.location} · ` : ''}
            <InlineEditableText
              as="span"
              editable={Boolean(inlineHero)}
              value={hero.availabilityText || String(year)}
              placeholder="Disponibilité"
              ariaLabel="Modifier la disponibilité"
              onCommit={inlineHero ? (val) => inlineHero('availabilityText', val) : undefined}
            />
          </span>
        </div>

        {/* Monumental Centered Editorial Display Typography */}
        <div className="max-w-4xl mx-auto text-center space-y-6 sm:space-y-8">
          {inlineHero ? (
            <InlineEditableText
              as="h1"
              editable
              value={hero.headline}
              placeholder="Votre titre principal…"
              ariaLabel="Modifier le titre du héro"
              onCommit={(val) => inlineHero('headline', val)}
              className="text-[2.15rem] sm:text-6xl lg:text-[74px] font-bold tracking-[-0.03em] leading-[1.05] sm:leading-[1.03] break-words"
              style={{
                fontFamily: 'var(--pf-font-display)',
                color: 'var(--pf-text)',
                textWrap: 'balance',
              }}
            />
          ) : (
            <h1
              className="text-[2.15rem] sm:text-6xl lg:text-[74px] font-bold tracking-[-0.03em] leading-[1.05] sm:leading-[1.03] break-words"
              style={{
                fontFamily: 'var(--pf-font-display)',
                color: 'var(--pf-text)',
                textWrap: 'balance',
              }}
            >
              {renderEditorialSerifHeadline(hero.headline)}
            </h1>
          )}

          {(hero.subheadline || inlineHero) && (
            inlineHero ? (
              <InlineEditableText
                as="p"
                editable
                multiline
                value={hero.subheadline}
                placeholder="Cliquez pour écrire votre accroche…"
                ariaLabel="Modifier le sous-titre du héro"
                onCommit={(val) => inlineHero('subheadline', val)}
                className="text-base sm:text-lg leading-relaxed max-w-2xl mx-auto"
                style={{ color: 'var(--pf-muted)' }}
              />
            ) : (
              <p
                className="text-base sm:text-lg leading-relaxed max-w-2xl mx-auto"
                style={{ color: 'var(--pf-muted)' }}
              >
                {hero.subheadline}
              </p>
            )
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-1">
            <MagneticButton
              type="button"
              onClick={() => { if (!inlineHero) scrollToPortfolioId(primaryTargetId); }}
              className="h-12 w-full sm:w-auto justify-center px-6 sm:px-7 text-sm font-semibold rounded-full inline-flex items-center gap-2 cursor-pointer hover:opacity-90 sm:whitespace-nowrap"
              style={{
                backgroundColor: 'var(--pf-accent)',
                color: 'var(--pf-accent-fg)',
              }}
            >
              <InlineEditableText
                as="span"
                editable={Boolean(inlineHero)}
                value={hero.ctaPrimaryLabel}
                placeholder="Bouton principal"
                ariaLabel="Modifier le bouton principal"
                onCommit={inlineHero ? (val) => inlineHero('ctaPrimaryLabel', val) : undefined}
              />
              <ArrowDownRight size={15} />
            </MagneticButton>
            <button
              type="button"
              onClick={() => { if (!inlineHero) scrollToPortfolioId('pf-contact'); }}
              className="h-12 w-full sm:w-auto justify-center px-5 sm:px-6 text-sm font-semibold rounded-full cursor-pointer transition-opacity hover:opacity-80 sm:whitespace-nowrap"
              style={{
                border: '1px solid var(--pf-border)',
                color: 'var(--pf-text)',
              }}
            >
              <InlineEditableText
                as="span"
                editable={Boolean(inlineHero)}
                value={hero.ctaSecondaryLabel}
                placeholder="Bouton secondaire"
                ariaLabel="Modifier le bouton secondaire"
                onCommit={inlineHero ? (val) => inlineHero('ctaSecondaryLabel', val) : undefined}
              />
            </button>
          </div>
        </div>

        {/* Panoramic Monograph Portrait Plate */}
        <div className="mt-12 sm:mt-16 max-w-5xl mx-auto">
          <TiltedCard maxTiltDeg={2.5}>
            <figure className="space-y-3">
              <div
                className="w-full aspect-[16/9] sm:aspect-[21/9] min-h-[280px] sm:min-h-[380px] overflow-hidden relative flex items-center justify-center"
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
                  <div className="flex flex-col items-center gap-3 p-8 text-center">
                    <SplitBlurText
                      as="span"
                      immediate
                      text={hero.initials}
                      className="text-7xl sm:text-8xl italic font-bold"
                      style={{
                        fontFamily: 'var(--pf-font-display)',
                        color: 'var(--pf-accent)',
                      }}
                    />
                    {(hero.quoteText || inlineHero) && (
                      <p
                        className="text-sm sm:text-base italic max-w-md"
                        style={{ color: 'var(--pf-muted)', fontFamily: 'var(--pf-font-display)' }}
                      >
                        « <InlineEditableText
                          as="span"
                          editable={Boolean(inlineHero)}
                          value={hero.quoteText}
                          placeholder="Votre phrase signature…"
                          ariaLabel="Modifier la citation"
                          onCommit={inlineHero ? (val) => inlineHero('quoteText', val) : undefined}
                        /> »
                      </p>
                    )}
                  </div>
                )}
                <HeroPhotoUploadOverlay
                  editMode={editMode}
                  hasPhoto={Boolean(hero.heroImg)}
                  uploading={heroUploading}
                  onUploadHeroFile={onUploadHeroFile}
                />
              </div>
              <figcaption
                className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
                style={{ color: 'var(--pf-muted)' }}
              >
                <span>
                  Fig. 01 — {hero.fullName}
                  {hero.badgeLabel ? `, ${hero.badgeLabel}` : ''}
                </span>
                {(hero.signatureName || inlineHero) && (
                  <InlineEditableText
                    as="span"
                    editable={Boolean(inlineHero)}
                    value={hero.signatureName}
                    placeholder="Signature"
                    ariaLabel="Modifier la signature"
                    className="text-base italic font-semibold normal-case tracking-normal"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                    onCommit={inlineHero ? (val) => inlineHero('signatureName', val) : undefined}
                  />
                )}
              </figcaption>
            </figure>
          </TiltedCard>
        </div>
      </section>
      )}

      {ribbonItems.length > 0 && (
        <div
          style={{
            borderTop: '1px solid var(--pf-border)',
            backgroundColor: 'var(--pf-surface)',
          }}
        >
          <PortfolioMarqueeRibbon
            items={ribbonItems}
            separator="◆"
            durationSec={36}
            itemClassName="text-xs sm:text-sm font-mono uppercase tracking-[0.14em]"
          />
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
