import React, { useContext } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Github,
  Globe,
  Linkedin,
  Mail,
  MessageCircle,
  Palette,
  Sparkles,
  Star,
} from 'lucide-react';
import type {
  CVDocument,
  PortfolioData,
  PortfolioHeroVariant,
} from '../../types/wemantche';
import type {
  UnifiedContactInfo,
  UnifiedHeroContent,
} from '../../utils/portfolioUnified';
import { getUnifiedProjects } from '../../utils/portfolioUnified';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';
import { InlineEditableText } from './InlineEditableText';
import { MagneticButton } from './reactBits';
import { PortfolioRuntimeContext, scrollToPortfolioId } from './sharedPortfolio';

export interface AdaptivePortfolioHeroProps {
  variant: Exclude<PortfolioHeroVariant, 'theme-default'>;
  doc: CVDocument;
  data: PortfolioData;
  hero: UnifiedHeroContent;
  contact: UnifiedContactInfo;
  containerClass: string;
  primaryTargetId: string;
  isDark: boolean;
  editMode?: boolean;
  onUploadHeroFile?: (file: File) => void;
  heroUploading?: boolean;
}

function getLogoStripItems(doc: CVDocument, hero: UnifiedHeroContent): string[] {
  const companies = (doc.experiences || [])
    .map((exp) => exp.company?.trim())
    .filter((v): v is string => Boolean(v));
  const uniqueCompanies = Array.from(new Set(companies)).slice(0, 5);
  if (uniqueCompanies.length >= 3) return uniqueCompanies;

  const skills = (doc.skills || [])
    .map((s) => s.name?.trim())
    .filter((v): v is string => Boolean(v));
  const merged = Array.from(new Set([...uniqueCompanies, ...skills, ...hero.tickerItems])).slice(
    0,
    5
  );
  return merged;
}

function renderItalicTailHeadline(headline: string, tailCount = 2) {
  const words = (headline || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return headline;
  const splitIdx = Math.max(1, words.length - tailCount);
  const head = words.slice(0, splitIdx).join(' ');
  const tail = words.slice(splitIdx).join(' ');
  return (
    <>
      {head}{' '}
      <em
        className="italic font-normal"
        style={{
          fontFamily: "'Georgia', 'Times New Roman', serif",
          color: 'var(--pf-accent)',
        }}
      >
        {tail}
      </em>
    </>
  );
}

function HeroSocialIconRail({
  contact,
  orientation = 'vertical',
}: {
  contact: UnifiedContactInfo;
  orientation?: 'vertical' | 'horizontal';
}) {
  const items = [
    contact.linkedinUrl
      ? { key: 'li', href: contact.linkedinUrl, label: 'LinkedIn', Icon: Linkedin }
      : null,
    contact.githubUrl
      ? { key: 'gh', href: contact.githubUrl, label: 'GitHub', Icon: Github }
      : null,
    contact.behanceUrl
      ? { key: 'be', href: contact.behanceUrl, label: 'Behance', Icon: Palette }
      : null,
    contact.websiteUrl
      ? { key: 'web', href: contact.websiteUrl, label: 'Site web', Icon: Globe }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    href: string;
    label: string;
    Icon: React.ComponentType<{ size?: number }>;
  }>;

  if (items.length === 0) return null;

  return (
    <div
      className={
        orientation === 'vertical'
          ? 'hidden lg:flex flex-col items-center gap-4'
          : 'flex lg:hidden items-center justify-center gap-3'
      }
    >
      {items.map(({ key, href, label, Icon }) => (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          title={label}
          className="w-9 h-9 rounded-full flex items-center justify-center transition-all hover:-translate-y-0.5"
          style={{
            color: 'var(--pf-muted)',
            border: '1px solid var(--pf-border)',
            backgroundColor: 'color-mix(in srgb, var(--pf-surface) 75%, transparent)',
          }}
        >
          <Icon size={15} />
        </a>
      ))}
    </div>
  );
}

function handleDownloadCv(onTrackEvent?: (type: 'pdf_download', label?: string) => void) {
  onTrackEvent?.('pdf_download', 'hero_download');
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}

export function AdaptivePortfolioHero({
  variant,
  doc,
  data,
  hero,
  contact,
  containerClass,
  primaryTargetId,
  isDark,
  editMode,
  onUploadHeroFile,
  heroUploading,
}: AdaptivePortfolioHeroProps) {
  const { blockEditor, onTrackEvent } = useContext(PortfolioRuntimeContext);
  const inlineHero = editMode ? blockEditor?.onUpdateHeroField : undefined;
  const stripItems = getLogoStripItems(doc, hero);
  const heroStats = (data.stats || []).slice(0, 2);
  const topSkills = (doc.skills || []).slice(0, 2).map((s) => s.name).filter(Boolean);
  const featuredProject = getUnifiedProjects(data, doc)[0] || null;
  const primaryStat = heroStats[0] || {
    value: `${Math.max(1, doc.experiences?.length || 1)}+`,
    label: 'Expériences',
  };
  const displayHeadline = hero.headline?.trim() || `${hero.firstName} ${hero.lastName}`.trim();

  /* ──────────────────────────────────────────────────────────────────────────
   * 1. CENTERED ARCH & RIBBON (Sewood-inspired)
   * ────────────────────────────────────────────────────────────────────────── */
  if (variant === 'centered-arch') {
    const gradientFadeBg = isDark
      ? 'linear-gradient(90deg, var(--pf-text) 0%, var(--pf-text) 78%, color-mix(in srgb, var(--pf-text) 35%, transparent) 100%)'
      : 'linear-gradient(90deg, var(--pf-text) 0%, var(--pf-text) 80%, color-mix(in srgb, var(--pf-text) 28%, transparent) 100%)';

    return (
      <section
        id="pf-hero"
        className="relative overflow-hidden"
        style={{
          paddingTop: 'clamp(2.5rem, 5vw, 4.5rem)',
          backgroundImage: `radial-gradient(ellipse 36% 42% at 6% 32%, color-mix(in srgb, var(--pf-accent) 12%, transparent), transparent 72%), radial-gradient(ellipse 38% 42% at 92% 72%, color-mix(in srgb, var(--pf-accent) 14%, transparent), transparent 72%)`,
        }}
      >
        {/* Subtle decorative wireframe arcs matching reference composition */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 620"
          fill="none"
          className="pointer-events-none select-none absolute inset-0 w-full h-full opacity-35"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M -60 560 L -60 440 A 110 110 0 0 1 160 440 L 160 560"
            stroke="var(--pf-border)"
            strokeWidth="1.25"
          />
          <path
            d="M 1030 40 L 1030 190 A 110 110 0 0 0 1250 190 L 1250 40"
            stroke="var(--pf-border)"
            strokeWidth="1.25"
          />
        </svg>

        <div className={`${containerClass} relative z-10`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
            {/* Left social stack */}
            <div className="lg:col-span-2 flex justify-start">
              <HeroSocialIconRail contact={contact} orientation="vertical" />
            </div>

            {/* Center Portrait Arch + Hand-drawn Ribbon + Rotating Badge */}
            <div className="lg:col-span-8 flex flex-col items-center">
              <div className="relative w-full max-w-[340px] sm:max-w-[390px] aspect-[4/4.35] flex items-end justify-center mx-auto">
                {/* Arch backdrop */}
                <div
                  className="absolute inset-x-4 sm:inset-x-6 bottom-0 top-10 rounded-t-full border"
                  style={{
                    background: isDark
                      ? 'linear-gradient(180deg, color-mix(in srgb, var(--pf-surface) 92%, var(--pf-accent) 8%) 0%, var(--pf-surface) 100%)'
                      : 'linear-gradient(180deg, color-mix(in srgb, var(--pf-accent) 13%, var(--pf-surface)) 0%, color-mix(in srgb, var(--pf-bg) 88%, var(--pf-surface)) 100%)',
                    borderColor: 'color-mix(in srgb, var(--pf-border) 80%, transparent)',
                  }}
                />

                {/* Portrait */}
                <div className="relative z-10 w-[86%] h-[92%] rounded-t-full overflow-hidden flex items-end justify-center group">
                  {hero.heroImg ? (
                    <img
                      src={hero.heroImg}
                      alt={hero.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top grayscale contrast-105 group-hover:grayscale-0 transition-all duration-300"
                      style={{
                        maskImage: 'linear-gradient(180deg, #000 84%, transparent 100%)',
                        WebkitMaskImage: 'linear-gradient(180deg, #000 84%, transparent 100%)',
                      }}
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-6xl font-black tracking-tight"
                      style={{
                        color: 'var(--pf-accent)',
                        fontFamily: 'var(--pf-font-display)',
                      }}
                    >
                      {hero.initials}
                    </div>
                  )}
                  <HeroPhotoUploadOverlay
                    editMode={editMode}
                    hasPhoto={Boolean(hero.heroImg)}
                    uploading={heroUploading}
                    onUploadHeroFile={onUploadHeroFile}
                  />
                </div>

                {/* Sweeping accent loop ribbon SVG */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 420 420"
                  fill="none"
                  className="pointer-events-none select-none absolute inset-0 w-full h-full z-20"
                >
                  <path
                    d="M 38 232 C 20 264, 152 290, 294 260 C 378 242, 360 156, 302 182 C 254 202, 308 140, 344 106"
                    stroke="var(--pf-accent)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 38 286 C 14 316, 48 342, 56 320 C 62 304, 24 318, 22 364"
                    stroke="var(--pf-accent)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                </svg>

                {/* Circular "Discutons" CTA badge */}
                <button
                  type="button"
                  onClick={() => {
                    if (!inlineHero) scrollToPortfolioId('pf-contact');
                  }}
                  aria-label="Aller à la section contact"
                  className="absolute -right-2 sm:-right-8 top-4 sm:top-6 z-30 w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-105 group"
                >
                  <svg
                    viewBox="0 0 120 120"
                    className="absolute inset-0 w-full h-full animate-[spin_18s_linear_infinite]"
                    aria-hidden="true"
                  >
                    <defs>
                      <path
                        id="arch-talk-circle"
                        d="M 60, 60 m -42, 0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"
                      />
                    </defs>
                    <text
                      fill="var(--pf-text)"
                      fontSize="10.2"
                      fontWeight="700"
                      letterSpacing="2.4"
                    >
                      <textPath href="#arch-talk-circle">
                        • DISCUTONS • PARLONS •
                      </textPath>
                    </text>
                  </svg>
                  <span
                    className="w-11 h-11 rounded-full flex items-center justify-center border-4 shadow-sm"
                    style={{
                      backgroundColor: 'var(--pf-bg)',
                      borderColor: 'color-mix(in srgb, var(--pf-accent) 30%, transparent)',
                      color: 'var(--pf-accent)',
                    }}
                  >
                    <MessageCircle size={15} />
                  </span>
                </button>
              </div>

              {/* Monumental Name / Headline & Role */}
              <div className="mt-4 text-center space-y-2 max-w-3xl mx-auto px-2">
                {inlineHero ? (
                  <InlineEditableText
                    as="h1"
                    editable
                    value={hero.fullName}
                    placeholder="Votre nom complet…"
                    ariaLabel="Modifier le nom du héro"
                    onCommit={(val) => inlineHero('headline', val)}
                    className="text-[2.2rem] sm:text-5xl lg:text-[62px] font-black tracking-[-0.035em] leading-[1.02] break-words"
                    style={{
                      fontFamily: 'var(--pf-font-display)',
                      color: 'var(--pf-text)',
                    }}
                  />
                ) : (
                  <h1
                    className="text-[2.2rem] sm:text-5xl lg:text-[62px] font-black tracking-[-0.035em] leading-[1.02] break-words bg-clip-text text-transparent"
                    style={{
                      fontFamily: 'var(--pf-font-display)',
                      backgroundImage: gradientFadeBg,
                    }}
                  >
                    {hero.fullName}
                  </h1>
                )}

                <p
                  className="text-xs sm:text-sm font-semibold uppercase tracking-[0.2em]"
                  style={{ color: 'var(--pf-muted)' }}
                >
                  {inlineHero ? (
                    <InlineEditableText
                      as="span"
                      editable
                      value={hero.badgeLabel || hero.roleTitle}
                      placeholder="Poste / Spécialité"
                      ariaLabel="Modifier le rôle"
                      onCommit={(val) => inlineHero('badgeLabel', val)}
                    />
                  ) : (
                    hero.roleTitle
                  )}
                  {hero.location ? ` // ${hero.location}` : ''}
                </p>

                <div className="pt-2">
                  <HeroSocialIconRail contact={contact} orientation="horizontal" />
                </div>

                {/* Compact accessible CTAs */}
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-3">
                  <MagneticButton
                    type="button"
                    onClick={() => {
                      if (!inlineHero) scrollToPortfolioId(primaryTargetId);
                    }}
                    className="h-10 px-5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--pf-accent)',
                      color: 'var(--pf-accent-fg)',
                    }}
                  >
                    <InlineEditableText
                      as="span"
                      editable={Boolean(inlineHero)}
                      value={hero.ctaPrimaryLabel}
                      placeholder="Voir mes projets"
                      ariaLabel="Modifier le bouton principal"
                      onCommit={inlineHero ? (val) => inlineHero('ctaPrimaryLabel', val) : undefined}
                    />
                    <ArrowRight size={14} />
                  </MagneticButton>
                  <button
                    type="button"
                    onClick={() => {
                      if (!inlineHero) handleDownloadCv(onTrackEvent);
                    }}
                    className="h-10 px-4 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-80"
                    style={{
                      border: '1px solid var(--pf-border)',
                      color: 'var(--pf-text)',
                      backgroundColor: 'var(--pf-surface)',
                    }}
                  >
                    <Download size={14} />
                    <span>Télécharger CV</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="hidden lg:block lg:col-span-2" />
          </div>
        </div>

        {/* Bottom reference/skills strip */}
        {stripItems.length > 0 && (
          <div
            className="mt-10 sm:mt-14 py-5 border-t backdrop-blur-sm"
            style={{
              borderColor: 'var(--pf-border)',
              background:
                'linear-gradient(90deg, color-mix(in srgb, var(--pf-surface) 92%, transparent), color-mix(in srgb, var(--pf-accent) 6%, var(--pf-surface)), color-mix(in srgb, var(--pf-surface) 92%, transparent))',
            }}
          >
            <div className={`${containerClass} flex flex-wrap items-center justify-around gap-x-8 gap-y-3`}>
              {stripItems.map((item) => (
                <span
                  key={item}
                  className="text-sm sm:text-base font-extrabold tracking-tight opacity-70"
                  style={{ color: 'var(--pf-text)' }}
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * 2. EDITORIAL GLOW SPLIT (Techwitpro / Rafiq-inspired)
   * ────────────────────────────────────────────────────────────────────────── */
  if (variant === 'editorial-glow') {
    return (
      <section
        id="pf-hero"
        className="relative overflow-hidden"
        style={{
          paddingTop: 'clamp(3rem, 6vw, 5.25rem)',
          paddingBottom: 'clamp(2rem, 4vw, 3.5rem)',
        }}
      >
        <div className={`${containerClass} relative z-10`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-6">
              {(hero.availabilityText || inlineHero) && (
                <div
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium border"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--pf-surface) 88%, var(--pf-accent) 12%)',
                    borderColor: 'color-mix(in srgb, var(--pf-accent) 28%, var(--pf-border))',
                    color: 'var(--pf-text)',
                  }}
                >
                  <Sparkles size={12} style={{ color: 'var(--pf-accent)' }} />
                  {inlineHero ? (
                    <InlineEditableText
                      as="span"
                      editable
                      value={hero.availabilityText}
                      placeholder="Disponible pour de nouveaux projets"
                      ariaLabel="Modifier la disponibilité"
                      onCommit={(val) => inlineHero('availabilityText', val)}
                    />
                  ) : (
                    <span>{hero.availabilityText}</span>
                  )}
                </div>
              )}

              {inlineHero ? (
                <InlineEditableText
                  as="h1"
                  editable
                  value={displayHeadline}
                  placeholder="Votre titre accrocheur…"
                  ariaLabel="Modifier le titre du héro"
                  onCommit={(val) => inlineHero('headline', val)}
                  className="text-[2.2rem] sm:text-5xl lg:text-[58px] font-semibold tracking-[-0.03em] leading-[1.08] break-words"
                  style={{
                    fontFamily: 'var(--pf-font-display)',
                    color: 'var(--pf-text)',
                  }}
                />
              ) : (
                <h1
                  className="text-[2.2rem] sm:text-5xl lg:text-[58px] font-semibold tracking-[-0.03em] leading-[1.08] break-words"
                  style={{
                    fontFamily: 'var(--pf-font-display)',
                    color: 'var(--pf-text)',
                  }}
                >
                  {renderItalicTailHeadline(displayHeadline, 2)}
                </h1>
              )}

              {(hero.subheadline || inlineHero) &&
                (inlineHero ? (
                  <InlineEditableText
                    as="p"
                    editable
                    multiline
                    value={hero.subheadline}
                    placeholder="Présentez brièvement votre valeur…"
                    ariaLabel="Modifier le sous-titre du héro"
                    onCommit={(val) => inlineHero('subheadline', val)}
                    className="text-sm sm:text-base leading-relaxed max-w-lg"
                    style={{ color: 'var(--pf-muted)' }}
                  />
                ) : (
                  <p
                    className="text-sm sm:text-base leading-relaxed max-w-lg"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    {hero.subheadline}
                  </p>
                ))}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <MagneticButton
                  type="button"
                  onClick={() => {
                    if (!inlineHero) scrollToPortfolioId(primaryTargetId);
                  }}
                  className="h-11 px-6 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shadow-sm hover:opacity-92 transition-opacity"
                  style={{
                    backgroundColor: isDark ? 'var(--pf-accent)' : 'var(--pf-text)',
                    color: isDark ? 'var(--pf-accent-fg)' : 'var(--pf-bg)',
                  }}
                >
                  <InlineEditableText
                    as="span"
                    editable={Boolean(inlineHero)}
                    value={hero.ctaPrimaryLabel}
                    placeholder="Voir mes projets"
                    ariaLabel="Modifier le bouton principal"
                    onCommit={inlineHero ? (val) => inlineHero('ctaPrimaryLabel', val) : undefined}
                  />
                  <ArrowUpRight size={15} />
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => {
                    if (!inlineHero) scrollToPortfolioId('pf-contact');
                  }}
                  className="h-11 px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer border transition-colors hover:opacity-80"
                  style={{
                    borderColor: 'var(--pf-border)',
                    backgroundColor: 'var(--pf-surface)',
                    color: 'var(--pf-text)',
                  }}
                >
                  <InlineEditableText
                    as="span"
                    editable={Boolean(inlineHero)}
                    value={hero.ctaSecondaryLabel || 'Discutons'}
                    placeholder="Discutons"
                    ariaLabel="Modifier le bouton secondaire"
                    onCommit={inlineHero ? (val) => inlineHero('ctaSecondaryLabel', val) : undefined}
                  />
                  <MessageCircle size={14} />
                </button>
              </div>
            </div>

            {/* Right Portrait with Soft Radial Glow Halo */}
            <div className="lg:col-span-6 flex items-end justify-center relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-[320px] h-[320px] sm:w-[440px] sm:h-[440px] rounded-full blur-3xl opacity-65"
                style={{
                  background:
                    'radial-gradient(circle, color-mix(in srgb, var(--pf-accent) 42%, transparent) 0%, transparent 72%)',
                }}
              />
              <div className="relative z-10 w-full max-w-[420px] aspect-[4/4.6] overflow-hidden flex items-end justify-center group">
                {hero.heroImg ? (
                  <img
                    src={hero.heroImg}
                    alt={hero.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top grayscale contrast-105 group-hover:grayscale-0 transition-all duration-300"
                    style={{
                      maskImage:
                        'linear-gradient(180deg, #000 74%, transparent 100%)',
                      WebkitMaskImage:
                        'linear-gradient(180deg, #000 74%, transparent 100%)',
                    }}
                  />
                ) : (
                  <div
                    className="w-full h-full rounded-3xl border flex items-center justify-center text-7xl font-black"
                    style={{
                      backgroundColor: 'var(--pf-surface)',
                      borderColor: 'var(--pf-border)',
                      color: 'var(--pf-accent)',
                      fontFamily: 'var(--pf-font-display)',
                    }}
                  >
                    {hero.initials}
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
        </div>
      </section>
    );
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * 3. GEOMETRIC CIRCLE SPLIT (Portostar / Taylor-inspired)
   * ────────────────────────────────────────────────────────────────────────── */
  if (variant === 'geometric-circle') {
    return (
      <section
        id="pf-hero"
        className="relative overflow-hidden"
        style={{
          paddingTop: 'clamp(3rem, 6vw, 5.25rem)',
          paddingBottom: 'clamp(2.5rem, 5vw, 4.25rem)',
        }}
      >
        <div className={`${containerClass} relative z-10`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-6">
              <div
                className="text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: 'var(--pf-accent)' }}
              >
                {inlineHero ? (
                  <InlineEditableText
                    as="span"
                    editable
                    value={hero.fullName}
                    placeholder="Votre nom"
                    ariaLabel="Modifier le nom"
                    onCommit={(val) => inlineHero('badgeLabel', val)}
                  />
                ) : (
                  hero.fullName
                )}
              </div>

              {inlineHero ? (
                <InlineEditableText
                  as="h1"
                  editable
                  value={displayHeadline}
                  placeholder={`Bonjour, je suis ${hero.firstName}. Je suis ${hero.roleTitle}.`}
                  ariaLabel="Modifier le titre du héro"
                  onCommit={(val) => inlineHero('headline', val)}
                  className="text-[2.25rem] sm:text-5xl lg:text-[60px] font-extrabold tracking-[-0.035em] leading-[1.06] break-words"
                  style={{
                    fontFamily: 'var(--pf-font-display)',
                    color: 'var(--pf-text)',
                  }}
                />
              ) : (
                <h1
                  className="text-[2.25rem] sm:text-5xl lg:text-[60px] font-extrabold tracking-[-0.035em] leading-[1.06] break-words"
                  style={{
                    fontFamily: 'var(--pf-font-display)',
                    color: 'var(--pf-text)',
                  }}
                >
                  {displayHeadline}
                </h1>
              )}

              {(hero.subheadline || inlineHero) && (
                <p
                  className="text-sm sm:text-base leading-relaxed max-w-lg"
                  style={{ color: 'var(--pf-muted)' }}
                >
                  {inlineHero ? (
                    <InlineEditableText
                      as="span"
                      editable
                      multiline
                      value={hero.subheadline}
                      placeholder="Votre accroche concise…"
                      ariaLabel="Modifier le sous-titre"
                      onCommit={(val) => inlineHero('subheadline', val)}
                    />
                  ) : (
                    hero.subheadline
                  )}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <MagneticButton
                  type="button"
                  onClick={() => {
                    if (!inlineHero) scrollToPortfolioId('pf-contact');
                  }}
                  className="h-12 px-7 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer shadow-md hover:opacity-92 transition-opacity"
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                  }}
                >
                  <Mail size={14} />
                  <InlineEditableText
                    as="span"
                    editable={Boolean(inlineHero)}
                    value={hero.ctaPrimaryLabel || 'Me contacter'}
                    placeholder="Me contacter"
                    ariaLabel="Modifier le bouton principal"
                    onCommit={inlineHero ? (val) => inlineHero('ctaPrimaryLabel', val) : undefined}
                  />
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => {
                    if (!inlineHero) handleDownloadCv(onTrackEvent);
                  }}
                  className="h-12 px-4 text-xs sm:text-sm font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-75"
                  style={{ color: 'var(--pf-text)' }}
                >
                  <Download size={15} />
                  <span>Télécharger le CV</span>
                </button>
              </div>
            </div>

            {/* Right Portrait on Large Circle + Floating Accent Shapes */}
            <div className="lg:col-span-6 flex items-center justify-center relative py-4">
              <div className="relative w-full max-w-[410px] aspect-square flex items-end justify-center">
                {/* Soft circle backdrop */}
                <div
                  aria-hidden="true"
                  className="absolute inset-4 rounded-full"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--pf-accent) 13%, var(--pf-surface))',
                  }}
                />

                {/* Floating geometric dots & tilted triangle */}
                <span
                  aria-hidden="true"
                  className="absolute left-4 top-[46%] w-5 h-5 rounded-full"
                  style={{ backgroundColor: 'var(--pf-accent)' }}
                />
                <span
                  aria-hidden="true"
                  className="absolute right-8 top-14 w-3 h-3 rounded-full"
                  style={{ backgroundColor: 'var(--pf-accent)', opacity: 0.85 }}
                />
                <span
                  aria-hidden="true"
                  className="absolute right-2 bottom-28 w-4 h-4 rounded-full"
                  style={{ backgroundColor: 'var(--pf-accent)' }}
                />
                <svg
                  aria-hidden="true"
                  viewBox="0 0 60 60"
                  className="absolute -left-2 sm:-left-6 bottom-12 w-12 h-12 sm:w-14 sm:h-14 -rotate-12"
                >
                  <polygon
                    points="30,6 54,50 6,50"
                    fill="var(--pf-accent)"
                    stroke="var(--pf-accent)"
                    strokeWidth="6"
                    strokeLinejoin="round"
                  />
                </svg>

                {/* Portrait */}
                <div className="relative z-10 w-[82%] h-[94%] rounded-b-full overflow-hidden flex items-end justify-center group">
                  {hero.heroImg ? (
                    <img
                      src={hero.heroImg}
                      alt={hero.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-7xl font-black"
                      style={{
                        color: 'var(--pf-accent)',
                        fontFamily: 'var(--pf-font-display)',
                      }}
                    >
                      {hero.initials}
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
          </div>
        </div>
      </section>
    );
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * 4. GLASS SHOWCASE HERO (Grow+-inspired)
   * ────────────────────────────────────────────────────────────────────────── */
  const glassCardStyle: React.CSSProperties = {
    backgroundColor: isDark
      ? 'rgba(20, 22, 20, 0.72)'
      : 'rgba(255, 255, 255, 0.78)',
    border: '1px solid rgba(255, 255, 255, 0.35)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
  };

  return (
    <section
      id="pf-hero"
      className="relative overflow-hidden"
      style={{
        paddingTop: 'clamp(1.75rem, 3.5vw, 3rem)',
        paddingBottom: 'clamp(2rem, 4vw, 3.5rem)',
      }}
    >
      <div className={containerClass}>
        <div
          className="rounded-3xl border overflow-hidden shadow-sm"
          style={{
            background: isDark
              ? 'linear-gradient(135deg, color-mix(in srgb, var(--pf-surface) 96%, var(--pf-text) 4%) 0%, var(--pf-bg) 100%)'
              : 'linear-gradient(135deg, color-mix(in srgb, var(--pf-surface) 88%, var(--pf-text) 12%) 0%, var(--pf-bg) 100%)',
            borderColor: 'var(--pf-border)',
          }}
        >
          <div className="p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Serif Editorial Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="flex items-center gap-3">
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-xs"
                  style={{
                    backgroundColor: 'var(--pf-text)',
                    color: 'var(--pf-bg)',
                  }}
                >
                  {hero.initials}
                </span>
                <div className="min-w-0">
                  <div
                    className="text-xs sm:text-sm font-bold leading-tight truncate"
                    style={{ color: 'var(--pf-text)' }}
                  >
                    {primaryStat.value} {primaryStat.label}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--pf-muted)' }}>
                    {hero.roleTitle}
                  </div>
                </div>
              </div>

              <div>
                {inlineHero ? (
                  <InlineEditableText
                    as="h1"
                    editable
                    value={displayHeadline}
                    placeholder="Votre nom ou titre…"
                    ariaLabel="Modifier le titre du héro"
                    onCommit={(val) => inlineHero('headline', val)}
                    className="text-[2.6rem] sm:text-6xl lg:text-[72px] font-medium tracking-[-0.03em] leading-[1.02] break-words"
                    style={{
                      fontFamily: "'Georgia', 'Times New Roman', serif",
                      color: 'var(--pf-text)',
                    }}
                  />
                ) : (
                  <h1
                    className="text-[2.6rem] sm:text-6xl lg:text-[72px] font-medium tracking-[-0.03em] leading-[1.02] break-words"
                    style={{
                      fontFamily: "'Georgia', 'Times New Roman', serif",
                      color: 'var(--pf-text)',
                    }}
                  >
                    {displayHeadline}
                    <sup
                      className="text-[0.42em] font-sans font-bold ml-0.5 align-super"
                      style={{ color: 'var(--pf-accent)' }}
                    >
                      +
                    </sup>
                  </h1>
                )}
              </div>

              <div className="border-t pt-4 space-y-3" style={{ borderColor: 'var(--pf-border)' }}>
                <p
                  className="text-sm sm:text-[15px] leading-relaxed max-w-md"
                  style={{ color: 'var(--pf-muted)' }}
                >
                  {inlineHero ? (
                    <InlineEditableText
                      as="span"
                      editable
                      multiline
                      value={hero.subheadline}
                      placeholder="Décrivez votre impact en une phrase…"
                      ariaLabel="Modifier le sous-titre"
                      onCommit={(val) => inlineHero('subheadline', val)}
                    />
                  ) : (
                    hero.subheadline
                  )}
                </p>

                <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--pf-muted)' }}>
                  <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--pf-text)' }}>
                    <Star size={12} fill="currentColor" style={{ color: 'var(--pf-accent)' }} />
                    {hero.availabilityText || 'Profil vérifié'}
                  </span>
                  {hero.location && (
                    <>
                      <span>·</span>
                      <span>{hero.location}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t" style={{ borderColor: 'var(--pf-border)' }}>
                <MagneticButton
                  type="button"
                  onClick={() => {
                    if (!inlineHero) scrollToPortfolioId(primaryTargetId);
                  }}
                  className="h-11 px-6 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: isDark ? 'var(--pf-accent)' : 'var(--pf-text)',
                    color: isDark ? 'var(--pf-accent-fg)' : 'var(--pf-bg)',
                  }}
                >
                  <InlineEditableText
                    as="span"
                    editable={Boolean(inlineHero)}
                    value={hero.ctaPrimaryLabel || 'Voir mes projets'}
                    placeholder="Voir mes projets"
                    ariaLabel="Modifier le bouton principal"
                    onCommit={inlineHero ? (val) => inlineHero('ctaPrimaryLabel', val) : undefined}
                  />
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => {
                    if (!inlineHero) scrollToPortfolioId('pf-contact');
                  }}
                  className="text-xs sm:text-sm font-semibold inline-flex items-center gap-1 border-b pb-0.5 cursor-pointer hover:opacity-75"
                  style={{
                    color: 'var(--pf-text)',
                    borderColor: 'var(--pf-text)',
                  }}
                >
                  <span>{hero.ctaSecondaryLabel || 'Me contacter'}</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </div>

            {/* Right Framed Gradient Portrait + Floating Glass Cards */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <div className="relative w-full max-w-[390px] sm:max-w-[430px] pt-4 pb-6 px-2 sm:px-6">
                {/* Gradient Portrait Frame */}
                <div
                  className="relative w-[86%] mx-auto aspect-[3/4] rounded-[28px] overflow-hidden shadow-xl group"
                  style={{
                    background:
                      'linear-gradient(155deg, var(--pf-accent) 0%, color-mix(in srgb, var(--pf-accent) 55%, var(--pf-text)) 100%)',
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
                    <div
                      className="w-full h-full flex items-center justify-center text-7xl font-black"
                      style={{
                        color: 'var(--pf-accent-fg)',
                        fontFamily: 'var(--pf-font-display)',
                      }}
                    >
                      {hero.initials}
                    </div>
                  )}
                  <HeroPhotoUploadOverlay
                    editMode={editMode}
                    hasPhoto={Boolean(hero.heroImg)}
                    uploading={heroUploading}
                    onUploadHeroFile={onUploadHeroFile}
                  />
                </div>

                {/* Left floating highlight pills */}
                {topSkills.length > 0 && (
                  <div className="hidden sm:flex flex-col gap-2 absolute left-0 top-[24%] z-20">
                    {topSkills.map((sk, idx) => (
                      <div
                        key={sk}
                        className={`rounded-full px-3 py-1.5 text-[11px] font-semibold shadow-md inline-flex items-center gap-1.5 ${
                          idx === 1 ? 'ml-4' : ''
                        }`}
                        style={{
                          ...glassCardStyle,
                          color: 'var(--pf-text)',
                        }}
                      >
                        <span
                          className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'var(--pf-accent)',
                            color: 'var(--pf-accent-fg)',
                          }}
                        >
                          <Check size={10} />
                        </span>
                        <span className="max-w-[140px] truncate">{sk}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Top-right floating glass metric card */}
                <div
                  className="absolute right-0 sm:-right-1 top-[10%] z-20 rounded-2xl px-4 py-3 shadow-lg min-w-[116px]"
                  style={glassCardStyle}
                >
                  <div
                    className="text-[10px] font-mono uppercase tracking-wider"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    Impact
                  </div>
                  <div
                    className="text-2xl font-black tracking-tight tabular-nums leading-tight"
                    style={{ color: 'var(--pf-text)' }}
                  >
                    {primaryStat.value}
                  </div>
                  <div
                    className="text-[10.5px] leading-snug max-w-[105px] truncate"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    {primaryStat.label}
                  </div>
                </div>

                {/* Bottom-right featured project/role glass card */}
                <div
                  className="absolute right-0 sm:-right-2 bottom-2 z-20 rounded-2xl p-3 shadow-xl flex items-center gap-2.5 max-w-[235px]"
                  style={glassCardStyle}
                >
                  <div
                    className="w-11 h-11 rounded-xl shrink-0 overflow-hidden flex items-center justify-center font-bold text-xs"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--pf-accent) 22%, var(--pf-surface))',
                      color: 'var(--pf-accent)',
                    }}
                  >
                    {featuredProject?.imageUrl ? (
                      <img
                        src={featuredProject.imageUrl}
                        alt=""
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <ArrowUpRight size={18} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-[11.5px] font-bold truncate leading-tight"
                      style={{ color: 'var(--pf-text)' }}
                    >
                      {featuredProject?.title || hero.roleTitle}
                    </div>
                    <div
                      className="text-[10px] truncate"
                      style={{ color: 'var(--pf-muted)' }}
                    >
                      {featuredProject?.category || hero.fullName}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Strip */}
          {stripItems.length > 0 && (
            <div
              className="px-6 sm:px-10 py-4 border-t flex flex-wrap items-center justify-around gap-x-6 gap-y-2"
              style={{
                borderColor: 'var(--pf-border)',
                backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.85)',
              }}
            >
              {stripItems.map((item) => (
                <span
                  key={item}
                  className="text-xs sm:text-sm font-bold tracking-tight opacity-75"
                  style={{ color: 'var(--pf-text)' }}
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
