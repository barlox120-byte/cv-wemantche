import React, { useState } from 'react';
import { ArrowUpRight, Mail, Pencil } from 'lucide-react';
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

export function DevMinimalPortfolio({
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
  const [lightboxItem, setLightboxItem] = useState<LightboxProjectItem | null>(null);

  const fullName = doc.personal.fullName || 'Développeur';
  const { first: firstName } = splitFullName(fullName);
  const initials = getInitials(fullName);

  const heroImg = getSlotImageUrl(data, doc, 'hero', { allowCvPhotoFallback: true });
  const skills = (doc.skills || []).slice(0, 14);
  const projects = doc.projects || [];
  const experiences = (doc.experiences || []).slice(0, 6);

  const githubUrl = safeExternalUrl(
    data.socialLinks.github ||
      (doc.personal.website && /github\.com/i.test(doc.personal.website)
        ? doc.personal.website
        : '')
  );
  const linkedinUrl = safeExternalUrl(data.socialLinks.linkedin || doc.personal.linkedin);
  const websiteUrl = safeExternalUrl(data.socialLinks.website || doc.personal.website);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const skillsMeta = getSectionMeta(data, 'skills', 'Stack technique');
  const projectsMeta = getSectionMeta(data, 'projects', 'Projets phares');
  const expMeta = getSectionMeta(data, 'experience', 'Expérience');

  const gridColsClass =
    tokens.projectLayout === 'bento' && projects.length === 3
      ? 'grid-cols-1 sm:grid-cols-2'
      : tokens.gridColumns === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div
      className="min-h-screen overflow-x-clip"
      style={{
        backgroundColor: 'var(--pf-bg)',
        color: 'var(--pf-text)',
        fontFamily: 'var(--pf-font-body)',
      }}
    >
      {/* Clean 3-Zone Top Bar */}
      <header
        className="w-full"
        style={{ borderBottom: '1px solid var(--pf-border)' }}
      >
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#dm-hero"
            className="text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
          >
            {fullName}
          </a>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            style={{ color: 'var(--pf-muted)' }}
          >
            {skills.length > 0 && (
              <button type="button" onClick={() => scrollTo('dm-skills')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
                Stack
              </button>
            )}
            <button type="button" onClick={() => scrollTo('dm-projects')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              Projets
            </button>
            <button type="button" onClick={() => scrollTo('dm-experience')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              Parcours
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
            Contact
          </button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-5 sm:px-8">
        {/* Crisp Editorial Hero */}
        <section
          id="dm-hero"
          className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center"
          style={{ paddingBlock: 'var(--pf-section-py)' }}
        >
          <div className="md:col-span-8 space-y-5 order-2 md:order-1">
            {data.availabilityText && (
              <p className="text-xs font-medium" style={{ color: 'var(--pf-muted)' }}>
                {doc.personal.title}
                {doc.personal.location ? ` · ${doc.personal.location}` : ''}
                {` · ${data.availabilityText}`}
              </p>
            )}
            <h1
              className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]"
              style={{
                fontFamily: 'var(--pf-font-display)',
                color: 'var(--pf-text)',
                textWrap: 'balance',
              }}
            >
              {data.headline || `Bonjour, je suis ${firstName}.`}
            </h1>
            <p className="text-base leading-relaxed max-w-xl" style={{ color: 'var(--pf-muted)' }}>
              {data.subheadline}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollTo('dm-projects')}
                className="h-10 px-5 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent-fg)',
                  borderRadius: 'var(--pf-radius-sm)',
                }}
              >
                {data.ctaPrimaryLabel || 'Voir les projets'}
              </button>
              <button
                type="button"
                onClick={() => scrollTo('pf-contact')}
                className="h-10 px-5 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                style={{
                  border: '1px solid var(--pf-border)',
                  color: 'var(--pf-text)',
                  borderRadius: 'var(--pf-radius-sm)',
                }}
              >
                {data.ctaSecondaryLabel || 'Me contacter'}
              </button>
            </div>
          </div>

          <div className="md:col-span-4 flex md:justify-end order-1 md:order-2">
            <div
              className="w-36 h-36 sm:w-44 sm:h-44 overflow-hidden flex items-center justify-center shrink-0 relative"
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
                <span
                  className="text-4xl font-bold"
                  style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                >
                  {initials}
                </span>
              )}
              <HeroPhotoUploadOverlay
                editMode={editMode}
                hasPhoto={Boolean(heroImg)}
                uploading={heroUploading}
                compact
                onUploadHeroFile={onUploadHeroFile}
              />
            </div>
          </div>
        </section>

        {/* Clean Unboxed Stack Strip */}
        {isSectionVisible(data, 'skills') && skills.length > 0 && (
          <section
            id="dm-skills"
            className="space-y-4"
            style={{
              paddingBlock: '2.5rem',
              borderTop: '1px solid var(--pf-border)',
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <h2
                className="text-sm font-semibold"
                style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
              >
                {skillsMeta.title}
              </h2>
              <EditChip
                editMode={editMode}
                onClick={() => onSelectSection?.(skillsMeta.id)}
                label={skillsMeta.title}
              />
            </div>
            <div
              className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-mono"
              style={{ color: 'var(--pf-text)' }}
            >
              {skills.map((skill, idx) => (
                <React.Fragment key={skill.id}>
                  <span>{skill.name}</span>
                  {idx < skills.length - 1 && (
                    <span style={{ color: 'var(--pf-muted)' }} aria-hidden="true">/</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </section>
        )}

        {/* Featured Projects */}
        {isSectionVisible(data, 'projects') && (
          <section
            id="dm-projects"
            className="space-y-6"
            style={{
              paddingBlock: 'var(--pf-section-py)',
              borderTop: '1px solid var(--pf-border)',
            }}
          >
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-1">
                <h2
                  className="text-2xl font-bold tracking-tight"
                  style={{ fontFamily: 'var(--pf-font-display)' }}
                >
                  {projectsMeta.title}
                </h2>
                {projectsMeta.subtitle && (
                  <p className="text-sm" style={{ color: 'var(--pf-muted)' }}>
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

            {projects.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--pf-muted)' }}>
                Ajoutez vos projets dans le Studio CV ou dans l’onglet Projets pour les afficher ici.
              </p>
            ) : tokens.projectLayout === 'list' ? (
              <div className="divide-y" style={{ borderColor: 'var(--pf-border)' }}>
                {projects.map((proj, idx) => {
                  const imgUrl = getProjectImageUrl(data, proj.id, idx);
                  const meta = data.projectMeta?.[proj.id];
                  const techLine =
                    meta?.tags && meta.tags.length > 0
                      ? meta.tags.join(' · ')
                      : meta?.category || proj.role || '';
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
                      className="w-full py-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-baseline text-left cursor-pointer group"
                      style={{ borderColor: 'var(--pf-border)' }}
                    >
                      <div className="md:col-span-2 text-xs font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                        {proj.period || `0${idx + 1}`}
                      </div>
                      <div className="md:col-span-4 text-base font-bold group-hover:underline" style={{ fontFamily: 'var(--pf-font-display)' }}>
                        {proj.title}
                      </div>
                      <div className="md:col-span-5 space-y-1">
                        <p className="text-sm line-clamp-2" style={{ color: 'var(--pf-muted)' }}>
                          {proj.description}
                        </p>
                        {techLine && (
                          <div className="text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                            {techLine}
                          </div>
                        )}
                      </div>
                      <div className="md:col-span-1 flex md:justify-end">
                        <ArrowUpRight size={15} style={{ color: 'var(--pf-accent)' }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={`grid ${gridColsClass} gap-5`}>
                {projects.map((proj, idx) => {
                  const imgUrl = getProjectImageUrl(data, proj.id, idx);
                  const meta = data.projectMeta?.[proj.id];
                  const techLine =
                    meta?.tags && meta.tags.length > 0
                      ? meta.tags.join(' · ')
                      : meta?.category || proj.role || 'Projet';
                  const isFeatured = tokens.projectLayout === 'bento' && idx === 0;
                  return (
                    <article
                      key={proj.id}
                      className={`overflow-hidden flex flex-col ${isFeatured ? 'sm:col-span-2' : ''}`}
                      style={{
                        backgroundColor: 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }}
                    >
                      <div
                        className={`w-full overflow-hidden flex items-center justify-center ${
                          isFeatured ? 'aspect-[21/10]' : 'aspect-[16/10]'
                        }`}
                        style={{
                          backgroundColor: 'var(--pf-accent-soft)',
                          borderBottom: '1px solid var(--pf-border)',
                        }}
                      >
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={proj.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="p-5 text-center space-y-1">
                            <div
                              className="text-xs font-mono tabular-nums"
                              style={{ color: 'var(--pf-muted)' }}
                            >
                              0{idx + 1}
                            </div>
                            <div
                              className="text-base font-bold px-3 line-clamp-2"
                              style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                            >
                              {proj.title}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="p-5 flex flex-col gap-2.5 flex-1">
                        <div className="text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                          {techLine}
                        </div>
                        <h3
                          className="text-base font-bold tracking-tight line-clamp-1"
                          style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                        >
                          {proj.title}
                        </h3>
                        <p className="text-sm line-clamp-2 flex-1" style={{ color: 'var(--pf-muted)' }}>
                          {proj.description}
                        </p>
                        <button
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
                          className="mt-auto pt-1 inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer w-fit"
                          style={{ color: 'var(--pf-text)' }}
                        >
                          <span>Détails du projet</span>
                          <ArrowUpRight size={13} style={{ color: 'var(--pf-accent)' }} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Experience Timeline */}
        {isSectionVisible(data, 'experience') && experiences.length > 0 && (
          <section
            id="dm-experience"
            className="space-y-6"
            style={{
              paddingBlock: 'var(--pf-section-py)',
              borderTop: '1px solid var(--pf-border)',
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <h2
                className="text-2xl font-bold tracking-tight"
                style={{ fontFamily: 'var(--pf-font-display)' }}
              >
                {expMeta.title}
              </h2>
              <EditChip
                editMode={editMode}
                onClick={() => onSelectSection?.(expMeta.id)}
                label={expMeta.title}
              />
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--pf-border)' }}>
              {experiences.map((exp) => (
                <div
                  key={exp.id}
                  className="py-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 items-baseline"
                  style={{ borderColor: 'var(--pf-border)' }}
                >
                  <div
                    className="md:col-span-3 text-xs font-mono tabular-nums"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    {exp.period}
                  </div>
                  <div className="md:col-span-9 space-y-1">
                    <div
                      className="text-base font-bold"
                      style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                    >
                      {exp.role}
                      {exp.company ? ` — ${exp.company}` : ''}
                    </div>
                    {exp.description && (
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                        {exp.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {extraSectionsSlot}

      <div className="max-w-5xl mx-auto px-5 sm:px-8">
        {/* Contact Footer */}
        <footer
          id="pf-contact"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-6"
          style={{
            paddingBlock: 'var(--pf-section-py)',
            borderTop: '1px solid var(--pf-border)',
          }}
        >
          <div className="space-y-2">
            <h2
              className="text-2xl font-bold tracking-tight"
              style={{ fontFamily: 'var(--pf-font-display)' }}
            >
              Construisons quelque chose d’utile.
            </h2>
            <p className="text-sm" style={{ color: 'var(--pf-muted)' }}>
              {showContact && doc.personal.email
                ? 'Écrivez-moi directement pour discuter d’une mission ou d’un poste.'
                : 'Coordonnées disponibles via le propriétaire du lien.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
            {showContact && doc.personal.email && (
              <a
                href={`mailto:${doc.personal.email}`}
                className="h-10 px-5 text-xs font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent-fg)',
                  borderRadius: 'var(--pf-radius-sm)',
                }}
              >
                <Mail size={14} />
                <span>Envoyer un e-mail</span>
              </a>
            )}
            {githubUrl && (
              <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="text-xs hover:underline" style={{ color: 'var(--pf-text)' }}>
                GitHub
              </a>
            )}
            {linkedinUrl && (
              <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-xs hover:underline" style={{ color: 'var(--pf-text)' }}>
                LinkedIn
              </a>
            )}
            {websiteUrl && !githubUrl && (
              <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="text-xs hover:underline" style={{ color: 'var(--pf-text)' }}>
                Site web
              </a>
            )}
          </div>
        </footer>
      </div>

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
