import React, { useContext } from 'react';
import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { findPrimaryScrollTarget } from '../../utils/portfolioUnified';
import { resolveHeroVariant } from '../../data/portfolioHeroes';
import { AdaptivePortfolioHero } from './AdaptivePortfolioHero';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import { InlineEditableText } from './InlineEditableText';
import {
  CountUpMetric,
  MagneticButton,
  PortfolioDotMask,
  PortfolioMarqueeRibbon,
  ShinyText,
  SplitBlurText,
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

/** Split headline so the final words carry the accent color like a luxury dark studio hero */
function renderAccentedHeadline(headline: string) {
  const words = (headline || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return headline;
  const splitIdx = Math.max(1, words.length - 2);
  const head = words.slice(0, splitIdx).join(' ');
  const tail = words.slice(splitIdx).join(' ');
  return (
    <>
      {head}{' '}
      <span style={{ color: 'var(--pf-accent)' }}>{tail}</span>
    </>
  );
}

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
  const { blockEditor } = useContext(PortfolioRuntimeContext);
  const inlineHero = editMode ? blockEditor?.onUpdateHeroField : undefined;
  const containerClass = getContainerClass('agency-yellow');
  const primaryTargetId = findPrimaryScrollTarget(orderedSections, ['projects', 'services', 'about']);

  const heroStats = (data.stats || []).slice(0, 4);
  const customHeroVariant = resolveHeroVariant(data.heroVariant);
  const ribbonItems =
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
        variant="agency-yellow"
        hero={hero}
        orderedSections={orderedSections}
        onScrollTo={scrollToPortfolioId}
      />

      {/* Dramatic Dark Studio Founder Hero (inspired by Simon-Marie Fafolahan) */}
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
          backgroundImage:
            'radial-gradient(ellipse 60% 55% at 78% 36%, color-mix(in srgb, var(--pf-accent) 16%, transparent), transparent 72%)',
        }}
      >
        <PortfolioDotMask mode="grid" opacity={0.1} />

        <div className={`${containerClass} relative z-10 pt-10 sm:pt-16 lg:pt-20`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-end">
            <div className="lg:col-span-7 pb-10 sm:pb-14 lg:pb-20 space-y-7">
              {(hero.badgeLabel || hero.availabilityText || inlineHero) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono uppercase tracking-[0.16em]">
                  <span
                    className="inline-block w-6 h-[1.5px] shrink-0"
                    style={{ backgroundColor: 'var(--pf-accent)' }}
                    aria-hidden="true"
                  />
                  {(hero.badgeLabel || inlineHero) && (
                    inlineHero ? (
                      <InlineEditableText
                        as="span"
                        editable
                        value={hero.badgeLabel}
                        placeholder="Badge / Rôle"
                        ariaLabel="Modifier le badge"
                        onCommit={(val) => inlineHero('badgeLabel', val)}
                        style={{ color: 'var(--pf-text)' }}
                      />
                    ) : (
                      <span style={{ color: 'var(--pf-text)' }}>{hero.badgeLabel}</span>
                    )
                  )}
                  {(hero.availabilityText || inlineHero) && (
                    inlineHero ? (
                      <span style={{ color: 'var(--pf-accent)' }}>
                        · <InlineEditableText
                          as="span"
                          editable
                          value={hero.availabilityText}
                          placeholder="Disponibilité"
                          ariaLabel="Modifier la disponibilité"
                          onCommit={(val) => inlineHero('availabilityText', val)}
                        />
                      </span>
                    ) : (
                      <ShinyText style={{ color: 'var(--pf-accent)' }}>
                        · {hero.availabilityText}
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
                  className="text-[2.15rem] sm:text-5xl lg:text-[68px] font-extrabold tracking-[-0.035em] leading-[1.04] sm:leading-[1.02] break-words"
                  style={{
                    fontFamily: 'var(--pf-font-display)',
                    color: 'var(--pf-text)',
                    textWrap: 'balance',
                  }}
                />
              ) : (
                <h1
                  className="text-[2.15rem] sm:text-5xl lg:text-[68px] font-extrabold tracking-[-0.035em] leading-[1.04] sm:leading-[1.02] break-words"
                  style={{
                    fontFamily: 'var(--pf-font-display)',
                    color: 'var(--pf-text)',
                    textWrap: 'balance',
                  }}
                >
                  {renderAccentedHeadline(hero.headline)}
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
                    className="text-base sm:text-lg leading-relaxed max-w-xl"
                    style={{ color: 'var(--pf-muted)' }}
                  />
                ) : (
                  <p
                    className="text-base sm:text-lg leading-relaxed max-w-xl"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    {hero.subheadline}
                  </p>
                )
              )}

              <div className="flex flex-wrap items-center gap-3 sm:gap-3.5 pt-2">
                <MagneticButton
                  type="button"
                  onClick={() => { if (!inlineHero) scrollToPortfolioId(primaryTargetId); }}
                  className="h-12 w-full sm:w-auto justify-center px-6 sm:px-7 text-sm font-bold inline-flex items-center gap-2.5 cursor-pointer hover:opacity-90 sm:whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  {inlineHero ? (
                    <InlineEditableText
                      as="span"
                      editable
                      value={hero.ctaPrimaryLabel}
                      placeholder="Bouton principal"
                      ariaLabel="Modifier le bouton principal"
                      onCommit={(val) => inlineHero('ctaPrimaryLabel', val)}
                    />
                  ) : (
                    <span>{hero.ctaPrimaryLabel}</span>
                  )}
                  <ArrowRight size={16} />
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => { if (!inlineHero) scrollToPortfolioId('pf-contact'); }}
                  className="h-12 w-full sm:w-auto justify-center px-5 sm:px-6 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-80 sm:whitespace-nowrap"
                  style={{
                    color: 'var(--pf-text)',
                    borderBottom: '1px solid var(--pf-border)',
                  }}
                >
                  {inlineHero ? (
                    <InlineEditableText
                      as="span"
                      editable
                      value={hero.ctaSecondaryLabel}
                      placeholder="Bouton secondaire"
                      ariaLabel="Modifier le bouton secondaire"
                      onCommit={(val) => inlineHero('ctaSecondaryLabel', val)}
                    />
                  ) : (
                    <span>{hero.ctaSecondaryLabel}</span>
                  )}
                  <ArrowUpRight size={15} style={{ color: 'var(--pf-accent)' }} />
                </button>
              </div>

              {(contact.location || hero.quoteText || inlineHero) && (
                <div
                  className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm"
                  style={{ color: 'var(--pf-muted)' }}
                >
                  {contact.location && (
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <MapPin size={13} style={{ color: 'var(--pf-accent)' }} />
                      <span>{contact.location}</span>
                    </span>
                  )}
                  {(hero.quoteText || inlineHero) && (
                    <span className="italic max-w-md">
                      « <InlineEditableText
                        as="span"
                        editable={Boolean(inlineHero)}
                        value={hero.quoteText}
                        placeholder="Votre phrase signature…"
                        ariaLabel="Modifier la citation"
                        onCommit={inlineHero ? (val) => inlineHero('quoteText', val) : undefined}
                      /> »
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Borderless Tall Editorial Portrait fading seamlessly into canvas */}
            <div className="lg:col-span-5 relative flex items-end justify-center lg:justify-end">
              <div className="relative w-full max-w-[440px] aspect-[4/5] sm:aspect-[5/6] flex items-end justify-center overflow-hidden">
                {hero.heroImg ? (
                  <>
                    <img
                      src={hero.heroImg}
                      alt={hero.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                      style={{
                        maskImage: 'linear-gradient(to bottom, black 74%, transparent 100%)',
                        WebkitMaskImage: 'linear-gradient(to bottom, black 74%, transparent 100%)',
                      }}
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
                      style={{
                        background:
                          'linear-gradient(to top, var(--pf-bg) 8%, transparent 100%)',
                      }}
                      aria-hidden="true"
                    />
                  </>
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center gap-4 p-8 text-center"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--pf-accent) 18%, var(--pf-surface)), var(--pf-bg) 75%)',
                      border: '1px solid var(--pf-border)',
                      borderRadius: 'var(--pf-radius) var(--pf-radius) 0 0',
                      borderBottom: 'none',
                    }}
                  >
                    <SplitBlurText
                      as="span"
                      immediate
                      text={hero.initials}
                      className="text-8xl font-black tracking-tight"
                      style={{
                        fontFamily: 'var(--pf-font-display)',
                        color: 'var(--pf-accent)',
                      }}
                    />
                    <span
                      className="text-xs font-mono uppercase tracking-[0.2em]"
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
            </div>
          </div>

          {/* Anchored Bottom KPI Ledger inside Hero */}
          {heroStats.length > 0 && (
            <div
              className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-7"
              style={{ borderTop: '1px solid var(--pf-border)' }}
            >
              {heroStats.map((st, idx) => (
                <div key={st.id || idx} className="space-y-1">
                  <div
                    className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                    style={{
                      color: idx === 0 ? 'var(--pf-accent)' : 'var(--pf-text)',
                      fontFamily: 'var(--pf-font-display)',
                    }}
                  >
                    <CountUpMetric value={st.value} />
                  </div>
                  <div className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--pf-muted)' }}>
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          )}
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
