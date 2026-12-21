import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Download,
  Mail,
  Pencil,
} from 'lucide-react';
import { CVDocument, PortfolioData } from '../../types/wemantche';
import { ResolvedPortfolioThemeTokens } from '../../utils/portfolioSchema';
import {
  getInitials,
  getProjectImageUrl,
  getSlotImageUrl,
  safeExternalUrl,
  splitFullName,
} from '../../utils/portfolioHelpers';
import { LightboxProjectItem, PortfolioLightbox } from './PortfolioLightbox';
import { HeroPhotoUploadOverlay } from './HeroPhotoUploadOverlay';

interface Props {
  doc: CVDocument;
  data: PortfolioData;
  showContact: boolean;
  tokens: ResolvedPortfolioThemeTokens;
  editMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
  onUploadHeroFile?: (file: File) => void;
  heroUploading?: boolean;
  extraSectionsSlot?: React.ReactNode;
}

function isSectionVisible(data: PortfolioData, type: string): boolean {
  const sec = (data.sections || []).find((s) => s.type === type);
  return sec ? sec.enabled : true;
}

function getSectionMeta(data: PortfolioData, type: string, fallbackTitle: string, fallbackSubtitle = '') {
  const sec = (data.sections || []).find((s) => s.type === type);
  return {
    id: sec?.id || `sec-core-${type}`,
    title: sec?.title || fallbackTitle,
    subtitle: sec?.subtitle ?? fallbackSubtitle,
  };
}

function EditChip({
  editMode,
  onClick,
  label,
}: {
  editMode?: boolean;
  onClick?: () => void;
  label: string;
}) {
  if (!editMode || !onClick) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-7 px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
      style={{
        backgroundColor: 'var(--pf-accent)',
        color: 'var(--pf-accent-fg)',
        borderRadius: 'var(--pf-radius-sm)',
      }}
      aria-label={`Modifier ${label}`}
    >
      <Pencil size={11} />
      <span>Modifier</span>
    </button>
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
  extraSectionsSlot,
}: Props) {
  const [openServiceIdx, setOpenServiceIdx] = useState(0);
  const [lightboxItem, setLightboxItem] = useState<LightboxProjectItem | null>(null);

  const fullName = doc.personal.fullName || 'Votre Nom';
  const { first: firstName, rest: lastName } = splitFullName(fullName);
  const initials = getInitials(fullName);

  const heroImg = getSlotImageUrl(data, doc, 'hero', { allowCvPhotoFallback: true });
  const aboutImg = getSlotImageUrl(data, doc, 'about', {
    allowCvPhotoFallback: true,
    allowAnyFallbackIndex: 1,
  });

  const skills = (doc.skills || []).map((s) => s.name).filter(Boolean);
  const services = data.services.slice(0, 6);
  const marqueeWords =
    data.valuesTicker.length >= 3
      ? data.valuesTicker
      : services.map((s) => s.title).slice(0, 5);

  const projects = doc.projects || [];
  const linkedinUrl = safeExternalUrl(data.socialLinks.linkedin || doc.personal.linkedin);
  const websiteUrl = safeExternalUrl(data.socialLinks.website || doc.personal.website);
  const githubUrl = safeExternalUrl(data.socialLinks.github);
  const behanceUrl = safeExternalUrl(data.socialLinks.behance);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const servicesMeta = getSectionMeta(data, 'services', 'Services');
  const projectsMeta = getSectionMeta(data, 'projects', 'Réalisations sélectionnées');
  const aboutMeta = getSectionMeta(data, 'about', 'À propos');

  const gridColsClass =
    tokens.gridColumns === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <div
      className="min-h-screen overflow-x-clip"
      style={{
        backgroundColor: 'var(--pf-bg)',
        color: 'var(--pf-text)',
        fontFamily: 'var(--pf-font-body)',
      }}
    >
      {/* Clean Editorial 3-Zone Header */}
      <header
        className="w-full"
        style={{ borderBottom: '1px solid var(--pf-border)' }}
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#da-hero"
            className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
          >
            {firstName}
            <span style={{ color: 'var(--pf-accent)' }}>.</span>
          </a>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            style={{ color: 'var(--pf-muted)' }}
          >
            <button type="button" onClick={() => scrollTo('da-services')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              Services
            </button>
            {projects.length > 0 && (
              <button type="button" onClick={() => scrollTo('da-projects')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
                Projets
              </button>
            )}
            <button type="button" onClick={() => scrollTo('da-about')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              À propos
            </button>
          </nav>

          <button
            type="button"
            onClick={() => scrollTo('pf-contact')}
            className="h-9 px-4 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--pf-accent)',
              color: 'var(--pf-accent-fg)',
              borderRadius: 'var(--pf-radius-sm)',
            }}
          >
            Discutons
          </button>
        </div>
      </header>

      {/* Monograph Hero Stage */}
      <section
        id="da-hero"
        className="max-w-6xl mx-auto px-5 sm:px-8"
        style={{ paddingBlock: 'var(--pf-section-py)' }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-medium" style={{ color: 'var(--pf-muted)' }}>
                {data.badgeLabel || doc.personal.title}
                {doc.personal.location ? ` · ${doc.personal.location}` : ''}
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-tight leading-[1.06]"
                style={{
                  fontFamily: 'var(--pf-font-display)',
                  color: 'var(--pf-text)',
                  textWrap: 'balance',
                }}
              >
                {firstName}{' '}
                <span style={{ color: 'var(--pf-accent)' }}>{lastName}</span>
              </h1>
              <p
                className="text-base sm:text-lg leading-relaxed max-w-xl"
                style={{ color: 'var(--pf-muted)' }}
              >
                {data.subheadline}
              </p>
            </div>

            <div className="space-y-6">
              <blockquote
                className="text-sm sm:text-base italic max-w-lg"
                style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
              >
                « {data.quoteText} »
              </blockquote>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => scrollTo(projects.length > 0 ? 'da-projects' : 'da-services')}
                  className="h-11 px-6 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  <span>{data.ctaPrimaryLabel || 'Voir mes réalisations'}</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-11 px-5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                  style={{
                    border: '1px solid var(--pf-border)',
                    color: 'var(--pf-text)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  <Download size={14} />
                  <span>{data.ctaSecondaryLabel || 'Télécharger CV'}</span>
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
              {heroImg ? (
                <img
                  src={heroImg}
                  alt={fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="p-10 text-center space-y-2">
                  <div
                    className="text-7xl font-bold"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                  >
                    {initials}
                  </div>
                  <div className="text-sm font-medium" style={{ color: 'var(--pf-muted)' }}>
                    {doc.personal.title}
                  </div>
                </div>
              )}
              <HeroPhotoUploadOverlay
                editMode={editMode}
                hasPhoto={Boolean(heroImg)}
                uploading={heroUploading}
                onUploadHeroFile={onUploadHeroFile}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Ribbon Divider */}
      <div
        className="w-full py-4 px-5"
        style={{
          borderTop: '1px solid var(--pf-border)',
          borderBottom: '1px solid var(--pf-border)',
          backgroundColor: 'var(--pf-surface)',
        }}
      >
        <div
          className="max-w-6xl mx-auto flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm font-medium"
          style={{ color: 'var(--pf-muted)' }}
        >
          {marqueeWords.map((word, idx) => (
            <React.Fragment key={`${word}-${idx}`}>
              <span style={{ color: 'var(--pf-text)' }}>{word}</span>
              {idx < marqueeWords.length - 1 && (
                <span style={{ color: 'var(--pf-accent)' }} aria-hidden="true">·</span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Interactive Numbered Services Accordion */}
      {isSectionVisible(data, 'services') && services.length > 0 && (
        <section
          id="da-services"
          className="max-w-6xl mx-auto px-5 sm:px-8 space-y-8"
          style={{ paddingBlock: 'var(--pf-section-py)' }}
        >
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ fontFamily: 'var(--pf-font-display)' }}
              >
                {servicesMeta.title}
              </h2>
              {servicesMeta.subtitle && (
                <p className="text-sm sm:text-[15px]" style={{ color: 'var(--pf-muted)' }}>
                  {servicesMeta.subtitle}
                </p>
              )}
            </div>
            <EditChip
              editMode={editMode}
              onClick={() => onSelectSection?.(servicesMeta.id)}
              label={servicesMeta.title}
            />
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--pf-border)' }}>
            {services.map((srv, idx) => {
              const isOpen = idx === openServiceIdx;
              return (
                <div key={srv.id} style={{ borderColor: 'var(--pf-border)' }}>
                  <button
                    type="button"
                    onClick={() => setOpenServiceIdx(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="w-full py-5 sm:py-6 flex items-center justify-between gap-4 text-left cursor-pointer group"
                  >
                    <div className="flex items-baseline gap-5 sm:gap-8 min-w-0">
                      <span
                        className="text-xs font-mono tabular-nums shrink-0"
                        style={{ color: isOpen ? 'var(--pf-accent)' : 'var(--pf-muted)' }}
                      >
                        0{idx + 1}.
                      </span>
                      <span
                        className="text-xl sm:text-2xl font-bold tracking-tight truncate group-hover:opacity-80 transition-opacity"
                        style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                      >
                        {srv.title}
                      </span>
                    </div>
                    <ArrowUpRight
                      size={18}
                      className={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-45' : ''}`}
                      style={{ color: isOpen ? 'var(--pf-accent)' : 'var(--pf-muted)' }}
                    />
                  </button>

                  {isOpen && (
                    <div className="pb-6 pl-9 sm:pl-14 space-y-3 max-w-2xl">
                      <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                        {srv.description}
                      </p>
                      {srv.tags.length > 0 && (
                        <div className="text-xs flex flex-wrap gap-x-2 gap-y-1" style={{ color: 'var(--pf-text)' }}>
                          {srv.tags.map((tag, ti) => (
                            <React.Fragment key={`${tag}-${ti}`}>
                              <span>{tag}</span>
                              {ti < srv.tags.length - 1 && (
                                <span style={{ color: 'var(--pf-muted)' }} aria-hidden="true">·</span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Selected Projects */}
      {isSectionVisible(data, 'projects') && projects.length > 0 && (
        <section
          id="da-projects"
          className="w-full"
          style={{
            paddingBlock: 'var(--pf-section-py)',
            borderTop: '1px solid var(--pf-border)',
          }}
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight"
                  style={{ fontFamily: 'var(--pf-font-display)' }}
                >
                  {projectsMeta.title}
                </h2>
                {projectsMeta.subtitle && (
                  <p className="text-sm sm:text-[15px]" style={{ color: 'var(--pf-muted)' }}>
                    {projectsMeta.subtitle}
                  </p>
                )}
              </div>
              <EditChip
                editMode={editMode}
                onClick={() => onSelectSection?.(projectsMeta.id)}
                label={projectsMeta.title}
              />
            </div>

            {tokens.projectLayout === 'list' ? (
              <div className="divide-y" style={{ borderColor: 'var(--pf-border)' }}>
                {projects.map((proj, idx) => {
                  const imgUrl = getProjectImageUrl(data, proj.id, idx);
                  const meta = data.projectMeta?.[proj.id];
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() =>
                        setLightboxItem({
                          title: proj.title,
                          category: meta?.category,
                          role: proj.role,
                          period: proj.period,
                          description: proj.description,
                          tags: meta?.tags,
                          imageUrl: imgUrl,
                          linkUrl: meta?.linkUrl,
                        })
                      }
                      className="w-full py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center text-left cursor-pointer group"
                      style={{ borderColor: 'var(--pf-border)' }}
                    >
                      <div className="md:col-span-2 text-xs font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                        {proj.period || `0${idx + 1}`}
                      </div>
                      <div className="md:col-span-4 text-lg font-bold group-hover:underline" style={{ fontFamily: 'var(--pf-font-display)' }}>
                        {proj.title}
                      </div>
                      <div className="md:col-span-5 text-sm line-clamp-2" style={{ color: 'var(--pf-muted)' }}>
                        {proj.description}
                      </div>
                      <div className="md:col-span-1 flex md:justify-end">
                        <ArrowUpRight size={16} style={{ color: 'var(--pf-accent)' }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={`grid ${gridColsClass} gap-6`}>
                {projects.map((proj, idx) => {
                  const imgUrl = getProjectImageUrl(data, proj.id, idx);
                  const meta = data.projectMeta?.[proj.id];
                  const isFeatured = tokens.projectLayout === 'bento' && idx === 0;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() =>
                        setLightboxItem({
                          title: proj.title,
                          category: meta?.category,
                          role: proj.role,
                          period: proj.period,
                          description: proj.description,
                          tags: meta?.tags,
                          imageUrl: imgUrl,
                          linkUrl: meta?.linkUrl,
                        })
                      }
                      className={`text-left cursor-pointer group flex flex-col gap-3 ${
                        isFeatured ? 'md:col-span-2' : ''
                      }`}
                    >
                      <div
                        className={`w-full overflow-hidden flex items-center justify-center ${
                          isFeatured ? 'aspect-[21/10]' : 'aspect-[4/3]'
                        }`}
                        style={{
                          borderRadius: 'var(--pf-radius)',
                          backgroundColor: 'var(--pf-surface)',
                          border: '1px solid var(--pf-border)',
                        }}
                      >
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={proj.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <span
                            className="text-4xl font-bold font-mono tabular-nums"
                            style={{ color: 'var(--pf-accent)' }}
                          >
                            0{idx + 1}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs flex items-center gap-2" style={{ color: 'var(--pf-muted)' }}>
                          <span>{meta?.category || 'Projet'}</span>
                          {proj.period && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{proj.period}</span>
                            </>
                          )}
                        </div>
                        <h3
                          className="text-lg font-bold tracking-tight group-hover:underline"
                          style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                        >
                          {proj.title}
                        </h3>
                        <p className="text-sm line-clamp-2" style={{ color: 'var(--pf-muted)' }}>
                          {proj.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* About & Signature */}
      {isSectionVisible(data, 'about') && (
        <section
          id="da-about"
          className="w-full"
          style={{
            paddingBlock: 'var(--pf-section-py)',
            borderTop: '1px solid var(--pf-border)',
            backgroundColor: 'var(--pf-surface)',
          }}
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {aboutImg && (
              <div className="lg:col-span-5">
                <div
                  className="w-full aspect-[4/5] max-w-sm mx-auto lg:mx-0 overflow-hidden flex items-center justify-center"
                  style={{
                    borderRadius: 'var(--pf-radius)',
                    border: '1px solid var(--pf-border)',
                    backgroundColor: 'var(--pf-accent-soft)',
                  }}
                >
                  <img
                    src={aboutImg}
                    alt={fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
            )}

            <div className={`${aboutImg ? 'lg:col-span-7' : 'lg:col-span-10'} space-y-6`}>
              <div className="flex items-center justify-between gap-4">
                <h2
                  className="text-3xl sm:text-4xl font-bold tracking-tight"
                  style={{ fontFamily: 'var(--pf-font-display)' }}
                >
                  {aboutMeta.title}
                </h2>
                <EditChip
                  editMode={editMode}
                  onClick={() => onSelectSection?.(aboutMeta.id)}
                  label={aboutMeta.title}
                />
              </div>
              <p className="text-base leading-relaxed max-w-xl" style={{ color: 'var(--pf-muted)' }}>
                {doc.personal.summary || data.subheadline}
              </p>

              {skills.length > 0 && (
                <div className="text-xs sm:text-sm flex flex-wrap gap-x-3 gap-y-1.5" style={{ color: 'var(--pf-text)' }}>
                  {skills.slice(0, 8).map((s, i) => (
                    <React.Fragment key={`${s}-${i}`}>
                      <span>{s}</span>
                      {i < Math.min(skills.length, 8) - 1 && (
                        <span style={{ color: 'var(--pf-accent)' }} aria-hidden="true">·</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-6">
                <span
                  className="text-3xl sm:text-4xl"
                  style={{ fontFamily: "'Dancing Script', cursive", color: 'var(--pf-text)' }}
                >
                  {data.signatureName || fullName}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {extraSectionsSlot}

      {/* Clean Contact Footer */}
      <footer
        id="pf-contact"
        className="w-full py-10 px-5 sm:px-8"
        style={{ borderTop: '1px solid var(--pf-border)' }}
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="font-semibold" style={{ fontFamily: 'var(--pf-font-display)' }}>
            {fullName}
          </div>
          <div className="flex flex-wrap items-center gap-5" style={{ color: 'var(--pf-muted)' }}>
            {showContact && doc.personal.email && (
              <a
                href={`mailto:${doc.personal.email}`}
                className="inline-flex items-center gap-1.5 hover:underline"
                style={{ color: 'var(--pf-text)' }}
              >
                <Mail size={14} />
                <span>{doc.personal.email}</span>
              </a>
            )}
            {linkedinUrl && (
              <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                LinkedIn
              </a>
            )}
            {githubUrl && (
              <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                GitHub
              </a>
            )}
            {behanceUrl && (
              <a href={behanceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Behance
              </a>
            )}
            {websiteUrl && (
              <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Site web
              </a>
            )}
          </div>
        </div>
      </footer>

      <PortfolioLightbox
        item={lightboxItem}
        onClose={() => setLightboxItem(null)}
        isDark={tokens.isDark}
        accentColor={tokens.accent}
        contactEmail={doc.personal.email}
        showContact={showContact}
      />
    </div>
  );
}
