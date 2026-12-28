import React, { useContext } from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import { findPrimaryScrollTarget, getUnifiedProjects } from '../../utils/portfolioUnified';
import { resolveHeroVariant } from '../../data/portfolioHeroes';
import { AdaptivePortfolioHero } from './AdaptivePortfolioHero';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import { InlineEditableText } from './InlineEditableText';
import {
  CountUpMetric,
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
  PortfolioRuntimeContext,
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
  const { blockEditor } = useContext(PortfolioRuntimeContext);
  const inlineHero = editMode ? blockEditor?.onUpdateHeroField : undefined;
  const containerClass = getContainerClass('dev-minimal');
  const primaryTargetId = findPrimaryScrollTarget(orderedSections, ['projects', 'services', 'about']);

  const projectCount = getUnifiedProjects(data, doc).length;
  const skillCount = (doc.skills || []).length;
  const topSkills = (doc.skills || []).slice(0, 6).map((s) => s.name).filter(Boolean);
  const stackRibbon = hero.tickerItems.length > 0 ? hero.tickerItems : topSkills;
  const heroStats = (data.stats || []).slice(0, 4);
  const customHeroVariant = resolveHeroVariant(data.heroVariant);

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

      {/* High-Authority Engineering Portfolio Hero (inspired by Simon Avosse & Elton Hounnou) */}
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
        style={{ paddingBlock: 'clamp(3rem, 5.5vw, 5.25rem)' }}
      >
        <PortfolioDotMask mode="dots" opacity={0.14} />

        <div className={`${containerClass} relative z-10 space-y-12`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-6">
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono"
                style={{ color: 'var(--pf-muted)' }}
              >
                <span className="font-semibold" style={{ color: 'var(--pf-text)' }}>
                  Hello, je suis {hero.firstName}
                </span>
                {(hero.badgeLabel || inlineHero) && (
                  <>
                    <span aria-hidden="true">·</span>
                    {inlineHero ? (
                      <InlineEditableText
                        as="span"
                        editable
                        value={hero.badgeLabel}
                        placeholder="Badge / Spécialité"
                        ariaLabel="Modifier le badge"
                        onCommit={(val) => inlineHero('badgeLabel', val)}
                        style={{ color: 'var(--pf-accent)' }}
                      />
                    ) : (
                      <DecryptedText text={hero.badgeLabel} style={{ color: 'var(--pf-accent)' }} />
                    )}
                  </>
                )}
              </div>

              {inlineHero ? (
                <InlineEditableText
                  as="h1"
                  editable
                  value={hero.headline}
                  placeholder="Votre titre principal…"
                  ariaLabel="Modifier le titre du héro"
                  onCommit={(val) => inlineHero('headline', val)}
                  className="text-[2rem] sm:text-5xl lg:text-[54px] font-bold tracking-[-0.03em] leading-[1.08] sm:leading-[1.06] break-words"
                  style={{
                    fontFamily: 'var(--pf-font-display)',
                    color: 'var(--pf-text)',
                    textWrap: 'balance',
                  }}
                />
              ) : (
                <SplitBlurText
                  as="h1"
                  immediate
                  text={hero.headline}
                  className="text-[2rem] sm:text-5xl lg:text-[54px] font-bold tracking-[-0.03em] leading-[1.08] sm:leading-[1.06] break-words"
                  style={{
                    fontFamily: 'var(--pf-font-display)',
                    color: 'var(--pf-text)',
                    textWrap: 'balance',
                  }}
                />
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
                    className="text-base sm:text-[17px] leading-relaxed max-w-xl"
                    style={{ color: 'var(--pf-muted)' }}
                  />
                ) : (
                  <p
                    className="text-base sm:text-[17px] leading-relaxed max-w-xl"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    {hero.subheadline}
                  </p>
                )
              )}

              {topSkills.length > 0 && (
                <div
                  className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono pt-1"
                  style={{ color: 'var(--pf-text)' }}
                >
                  {topSkills.map((sk, idx) => (
                    <span key={sk} className="inline-flex items-center gap-3">
                      <span>{sk}</span>
                      {idx < topSkills.length - 1 && (
                        <span style={{ color: 'var(--pf-accent)' }} aria-hidden="true">
                          /
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <MagneticButton
                  type="button"
                  onClick={() => { if (!inlineHero) scrollToPortfolioId(primaryTargetId); }}
                  className="h-11 w-full sm:w-auto justify-center px-5 sm:px-6 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-90 sm:whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                    borderRadius: 'var(--pf-radius-sm)',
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
                  <ArrowRight size={14} />
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => { if (!inlineHero) scrollToPortfolioId('pf-contact'); }}
                  className="h-11 w-full sm:w-auto justify-center px-5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-80 sm:whitespace-nowrap"
                  style={{
                    border: '1px solid var(--pf-border)',
                    backgroundColor: 'var(--pf-surface)',
                    color: 'var(--pf-text)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  <Mail size={14} />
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

            {/* Structured Developer Identity Dossier Card */}
            <div className="lg:col-span-5">
              <TiltedCard maxTiltDeg={3.5}>
                <div
                  className="overflow-hidden"
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius)',
                  }}
                >
                  <div
                    className="aspect-[16/11] w-full overflow-hidden relative flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--pf-bg)',
                      borderBottom: '1px solid var(--pf-border)',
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
                          className="text-5xl font-bold tracking-tight"
                          style={{
                            fontFamily: 'var(--pf-font-display)',
                            color: 'var(--pf-accent)',
                          }}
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

                  {/* Razor-clean engineering metadata ledger */}
                  <dl
                    className="divide-y text-xs font-mono"
                    style={{ borderColor: 'var(--pf-border)' }}
                  >
                    <div className="px-5 py-3 flex items-center justify-between gap-4">
                      <dt style={{ color: 'var(--pf-muted)' }}>Profil</dt>
                      <dd className="font-semibold truncate text-right" style={{ color: 'var(--pf-text)' }}>
                        {hero.fullName}
                      </dd>
                    </div>
                    {contact.location && (
                      <div className="px-5 py-3 flex items-center justify-between gap-4" style={{ borderColor: 'var(--pf-border)' }}>
                        <dt style={{ color: 'var(--pf-muted)' }}>Localisation</dt>
                        <dd className="truncate text-right" style={{ color: 'var(--pf-text)' }}>
                          {contact.location}
                        </dd>
                      </div>
                    )}
                    {(hero.availabilityText || inlineHero) && (
                      <div className="px-5 py-3 flex items-center justify-between gap-4" style={{ borderColor: 'var(--pf-border)' }}>
                        <dt style={{ color: 'var(--pf-muted)' }}>Disponibilité</dt>
                        <dd className="truncate text-right font-semibold" style={{ color: 'var(--pf-accent)' }}>
                          <InlineEditableText
                            as="span"
                            editable={Boolean(inlineHero)}
                            value={hero.availabilityText}
                            placeholder="Disponibilité"
                            ariaLabel="Modifier la disponibilité"
                            onCommit={inlineHero ? (val) => inlineHero('availabilityText', val) : undefined}
                          />
                        </dd>
                      </div>
                    )}
                    <div className="px-5 py-3 grid grid-cols-2 gap-4" style={{ borderColor: 'var(--pf-border)' }}>
                      <div>
                        <div className="text-[11px]" style={{ color: 'var(--pf-muted)' }}>Projets</div>
                        <div className="text-sm font-bold tabular-nums" style={{ color: 'var(--pf-text)' }}>
                          <CountUpMetric value={String(projectCount)} />
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px]" style={{ color: 'var(--pf-muted)' }}>Compétences</div>
                        <div className="text-sm font-bold tabular-nums" style={{ color: 'var(--pf-text)' }}>
                          <CountUpMetric value={String(skillCount)} />
                        </div>
                      </div>
                    </div>
                  </dl>
                </div>
              </TiltedCard>
            </div>
          </div>

          {heroStats.length > 0 && (
            <div
              className="pt-8 grid grid-cols-2 lg:grid-cols-4 gap-6"
              style={{ borderTop: '1px solid var(--pf-border)' }}
            >
              {heroStats.map((st, idx) => (
                <div key={st.id || idx} className="space-y-1">
                  <div
                    className="text-2xl sm:text-3xl font-bold tracking-tight"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                  >
                    <CountUpMetric value={st.value} />
                  </div>
                  <div className="text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      )}

      {stackRibbon.length > 0 && (
        <div
          style={{
            borderTop: '1px solid var(--pf-border)',
            backgroundColor: 'var(--pf-surface)',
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
