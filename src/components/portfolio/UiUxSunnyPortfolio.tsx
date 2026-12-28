import React, { useContext } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { findPrimaryScrollTarget, getUnifiedProjects } from '../../utils/portfolioUnified';
import { resolveHeroVariant } from '../../data/portfolioHeroes';
import { AdaptivePortfolioHero } from './AdaptivePortfolioHero';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import { InlineEditableText } from './InlineEditableText';
import {
  CountUpMetric,
  MagneticButton,
  PortfolioDotMask,
  PortfolioMarqueeRibbon,
  ProjectCoverFallback,
  ShinyText,
  SpotlightCard,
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

/** Render CarlDev-style bold centered poster headline with accent underline on final word */
function renderPosterHeadline(headline: string) {
  const words = (headline || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return headline;
  const lead = words.slice(0, -1).join(' ');
  const last = words[words.length - 1];
  return (
    <>
      {lead}{' '}
      <span className="relative inline-block">
        <span className="relative z-10" style={{ color: 'var(--pf-accent)' }}>
          {last}
        </span>
        <span
          aria-hidden="true"
          className="block absolute left-0 right-0 bottom-1 h-[0.14em] rounded-full opacity-30"
          style={{ backgroundColor: 'var(--pf-accent)' }}
        />
      </span>
    </>
  );
}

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
  const { blockEditor } = useContext(PortfolioRuntimeContext);
  const inlineHero = editMode ? blockEditor?.onUpdateHeroField : undefined;
  const containerClass = getContainerClass('uiux-sunny');
  const primaryTargetId = findPrimaryScrollTarget(orderedSections, ['projects', 'services', 'about']);

  const featuredProject = getUnifiedProjects(data, doc)[0] || null;
  const heroStats = (data.stats || []).slice(0, 2);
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
        variant="uiux-sunny"
        hero={hero}
        orderedSections={orderedSections}
        onScrollTo={scrollToPortfolioId}
      />

      {/* Bold Poster Studio Hero + Bento Showcase Strip (inspired by CarlDev / Carlos Djanato) */}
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
      <section
        id="pf-hero"
        className="relative overflow-hidden"
        style={{
          paddingTop: 'clamp(3rem, 6vw, 5.5rem)',
          paddingBottom: 'clamp(2.5rem, 5vw, 4.5rem)',
          backgroundImage:
            'radial-gradient(ellipse 65% 48% at 50% 10%, color-mix(in srgb, var(--pf-accent) 11%, transparent), transparent 72%)',
        }}
      >
        <PortfolioDotMask mode="dots" opacity={0.18} />

        <div className={`${containerClass} relative z-10 space-y-12 sm:space-y-16`}>
          <div className="max-w-4xl mx-auto text-center space-y-6">
            {(hero.badgeLabel || hero.availabilityText || inlineHero) && (
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-mono uppercase tracking-[0.14em]">
                {(hero.badgeLabel || inlineHero) && (
                  <InlineEditableText
                    as="span"
                    editable={Boolean(inlineHero)}
                    value={hero.badgeLabel}
                    placeholder="Badge"
                    ariaLabel="Modifier le badge"
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={inlineHero ? (val) => inlineHero('badgeLabel', val) : undefined}
                  />
                )}
                {(hero.badgeLabel || inlineHero) && (hero.availabilityText || inlineHero) && (
                  <span aria-hidden="true" style={{ color: 'var(--pf-muted)' }}>·</span>
                )}
                {(hero.availabilityText || inlineHero) && (
                  inlineHero ? (
                    <InlineEditableText
                      as="span"
                      editable
                      value={hero.availabilityText}
                      placeholder="Disponibilité"
                      ariaLabel="Modifier la disponibilité"
                      className="font-semibold"
                      style={{ color: 'var(--pf-accent)' }}
                      onCommit={(val) => inlineHero('availabilityText', val)}
                    />
                  ) : (
                    <ShinyText className="font-semibold" style={{ color: 'var(--pf-accent)' }}>
                      {hero.availabilityText}
                    </ShinyText>
                  )
                )}
              </div>
            )}

            {inlineHero ? (
              <InlineEditableText
                as="h1"
                editable
                value={hero.headline}
                placeholder="Votre titre principal…"
                ariaLabel="Modifier le titre du héro"
                onCommit={(val) => inlineHero('headline', val)}
                className="text-[2.15rem] sm:text-6xl lg:text-[76px] font-black tracking-[-0.04em] leading-[1.02] sm:leading-[0.98] break-words"
                style={{
                  fontFamily: 'var(--pf-font-display)',
                  color: 'var(--pf-text)',
                  textWrap: 'balance',
                }}
              />
            ) : (
              <h1
                className="text-[2.15rem] sm:text-6xl lg:text-[76px] font-black tracking-[-0.04em] leading-[1.02] sm:leading-[0.98] break-words"
                style={{
                  fontFamily: 'var(--pf-font-display)',
                  color: 'var(--pf-text)',
                  textWrap: 'balance',
                }}
              >
                {renderPosterHeadline(hero.headline)}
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

            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-3.5 pt-2">
              <MagneticButton
                type="button"
                onClick={() => { if (!inlineHero) scrollToPortfolioId(primaryTargetId); }}
                className="h-12 w-full sm:w-auto justify-center px-6 sm:px-8 text-sm font-bold rounded-full inline-flex items-center gap-2 cursor-pointer hover:opacity-90 sm:whitespace-nowrap"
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
                <ArrowRight size={15} />
              </MagneticButton>
              <button
                type="button"
                onClick={() => { if (!inlineHero) scrollToPortfolioId('pf-contact'); }}
                className="h-12 w-full sm:w-auto justify-center px-6 sm:px-7 text-sm font-semibold rounded-full cursor-pointer transition-opacity hover:opacity-80 sm:whitespace-nowrap"
                style={{
                  border: '1px solid var(--pf-border)',
                  backgroundColor: 'var(--pf-bg)',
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

          {/* 3-Tile Asymmetric Bento Showcase Strip directly below CTAs */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            {/* Tile 1: Framed Candidate Portrait */}
            <TiltedCard className="md:col-span-4 flex flex-col" maxTiltDeg={3}>
              <div
                className="flex-1 min-h-[260px] overflow-hidden relative flex items-center justify-center"
                style={{
                  borderRadius: 'calc(var(--pf-radius) + 4px)',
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
                  <div className="flex flex-col items-center gap-2 p-6 text-center">
                    <span
                      className="text-6xl font-black"
                      style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                    >
                      {hero.initials}
                    </span>
                    <span className="text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                      {hero.fullName}
                    </span>
                  </div>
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

            {/* Tile 2: Featured Real Project or Signature Statement */}
            <div className="md:col-span-5 flex flex-col">
              {featuredProject ? (
                <SpotlightCard
                  as="button"
                  onClick={() => scrollToPortfolioId(primaryTargetId)}
                  className="flex-1 text-left cursor-pointer group flex flex-col"
                  style={{
                    borderRadius: 'calc(var(--pf-radius) + 4px)',
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                  }}
                >
                  {featuredProject.imageUrl ? (
                    <div className="aspect-[16/9] w-full overflow-hidden">
                      <img
                        src={featuredProject.imageUrl}
                        alt={featuredProject.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                  ) : (
                    <ProjectCoverFallback
                      title={featuredProject.title}
                      category={featuredProject.category || 'Projet phare'}
                      index={0}
                      compact
                    />
                  )}
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono uppercase tracking-wider" style={{ color: 'var(--pf-accent)' }}>
                        Projet à la une
                      </div>
                      <div
                        className="text-base font-bold truncate"
                        style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                      >
                        {featuredProject.title}
                      </div>
                    </div>
                    <ArrowUpRight
                      size={18}
                      className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      style={{ color: 'var(--pf-accent)' }}
                    />
                  </div>
                </SpotlightCard>
              ) : (
                <SpotlightCard
                  className="flex-1 p-6 sm:p-8 flex flex-col justify-between"
                  style={{
                    borderRadius: 'calc(var(--pf-radius) + 4px)',
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                  }}
                >
                  <div className="text-[11px] font-mono uppercase tracking-wider" style={{ color: 'var(--pf-accent)' }}>
                    Approche
                  </div>
                  <p
                    className="text-xl sm:text-2xl font-bold leading-snug"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                  >
                    « <InlineEditableText
                      as="span"
                      editable={Boolean(inlineHero)}
                      multiline
                      value={hero.quoteText || hero.subheadline || hero.headline}
                      placeholder="Votre approche en une phrase…"
                      ariaLabel="Modifier la citation"
                      onCommit={inlineHero ? (val) => inlineHero('quoteText', val) : undefined}
                    /> »
                  </p>
                  <span className="text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                    {hero.fullName}
                  </span>
                </SpotlightCard>
              )}
            </div>

            {/* Tile 3: Key Metrics & Location Anchor */}
            <div className="md:col-span-3 flex flex-col gap-4">
              {heroStats.length > 0 ? (
                heroStats.map((st, idx) => (
                  <SpotlightCard
                    key={st.id || idx}
                    className="flex-1 p-5 flex flex-col justify-between"
                    style={{
                      borderRadius: 'calc(var(--pf-radius) + 4px)',
                      backgroundColor: idx === 0 ? 'var(--pf-accent)' : 'var(--pf-surface)',
                      color: idx === 0 ? 'var(--pf-accent-fg)' : 'var(--pf-text)',
                      border: idx === 0 ? '1px solid transparent' : '1px solid var(--pf-border)',
                    }}
                  >
                    <div
                      className="text-3xl sm:text-4xl font-black tracking-tight"
                      style={{ fontFamily: 'var(--pf-font-display)' }}
                    >
                      <CountUpMetric value={st.value} />
                    </div>
                    <div
                      className="text-xs font-medium opacity-85"
                      style={{ color: idx === 0 ? 'var(--pf-accent-fg)' : 'var(--pf-muted)' }}
                    >
                      {st.label}
                    </div>
                  </SpotlightCard>
                ))
              ) : (
                <SpotlightCard
                  className="flex-1 p-5 flex flex-col justify-between"
                  style={{
                    borderRadius: 'calc(var(--pf-radius) + 4px)',
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                  }}
                >
                  <div className="text-[11px] font-mono uppercase tracking-wider opacity-85">
                    Contact
                  </div>
                  <div className="space-y-1">
                    <div className="text-lg font-bold leading-snug" style={{ fontFamily: 'var(--pf-font-display)' }}>
                      {hero.fullName}
                    </div>
                    {contact.location && (
                      <div className="text-xs opacity-90">{contact.location}</div>
                    )}
                  </div>
                </SpotlightCard>
              )}
            </div>
          </div>
        </div>
      </section>
      )}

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
