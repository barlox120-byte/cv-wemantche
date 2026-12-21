import React, { useMemo, useState } from 'react';
import {
  Code2,
  Download,
  Layers,
  Layout,
  Lightbulb,
  Mail,
  Palette,
  Pencil,
  Smartphone,
} from 'lucide-react';
import { CVDocument, PortfolioData, PortfolioServiceItem } from '../../types/wemantche';
import { ResolvedPortfolioThemeTokens } from '../../utils/portfolioSchema';
import {
  getInitials,
  getProjectImageUrl,
  getSlotImageUrl,
  safeExternalUrl,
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

function ServiceIcon({ icon }: { icon: PortfolioServiceItem['icon'] }) {
  const cls = 'shrink-0';
  const style = { color: 'var(--pf-accent)' };
  switch (icon) {
    case 'code':
      return <Code2 size={22} className={cls} style={style} />;
    case 'palette':
      return <Palette size={22} className={cls} style={style} />;
    case 'smartphone':
      return <Smartphone size={22} className={cls} style={style} />;
    case 'layers':
      return <Layers size={22} className={cls} style={style} />;
    case 'sparkles':
      return <Lightbulb size={22} className={cls} style={style} />;
    case 'layout':
    default:
      return <Layout size={22} className={cls} style={style} />;
  }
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
  extraSectionsSlot,
}: Props) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Tous');
  const [lightboxItem, setLightboxItem] = useState<LightboxProjectItem | null>(null);

  const fullName = doc.personal.fullName || 'Votre Nom';
  const initials = getInitials(fullName);
  const heroImg = getSlotImageUrl(data, doc, 'hero', { allowCvPhotoFallback: true });
  const aboutImg = getSlotImageUrl(data, doc, 'about', {
    allowCvPhotoFallback: true,
    allowAnyFallbackIndex: 1,
  });

  const skills = (doc.skills || []).slice(0, 6);
  const services = data.services.slice(0, 6);
  const projects = doc.projects || [];

  const categories = useMemo(() => {
    const set = new Set<string>(['Tous']);
    projects.forEach((p) => {
      const cat = data.projectMeta?.[p.id]?.category;
      if (cat) set.add(cat);
    });
    return Array.from(set);
  }, [projects, data.projectMeta]);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'Tous') return projects;
    return projects.filter(
      (p) => (data.projectMeta?.[p.id]?.category || 'Projet') === selectedCategory
    );
  }, [projects, data.projectMeta, selectedCategory]);

  const linkedinUrl = safeExternalUrl(data.socialLinks.linkedin || doc.personal.linkedin);
  const websiteUrl = safeExternalUrl(data.socialLinks.website || doc.personal.website);
  const githubUrl = safeExternalUrl(data.socialLinks.github);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const aboutMeta = getSectionMeta(data, 'about', 'À propos');
  const servicesMeta = getSectionMeta(data, 'services', 'Services');
  const projectsMeta = getSectionMeta(data, 'projects', 'Projets sélectionnés');

  const gridColsClass =
    tokens.projectLayout === 'bento' && filteredProjects.length === 3
      ? 'grid-cols-1 md:grid-cols-2'
      : tokens.gridColumns === 2
        ? 'grid-cols-1 md:grid-cols-2'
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
      {/* Clean 3-Zone Header */}
      <header
        className="w-full"
        style={{ borderBottom: '1px solid var(--pf-border)' }}
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#ux-hero"
            className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
          >
            {fullName}
          </a>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            style={{ color: 'var(--pf-muted)' }}
          >
            <button type="button" onClick={() => scrollTo('ux-about')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              À propos
            </button>
            <button type="button" onClick={() => scrollTo('ux-services')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              Services
            </button>
            <button type="button" onClick={() => scrollTo('ux-projects')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              Projets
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
            Me contacter
          </button>
        </div>
      </header>

      {/* Gallery Hero Split */}
      <section
        id="ux-hero"
        className="max-w-6xl mx-auto px-5 sm:px-8"
        style={{ paddingBlock: 'var(--pf-section-py)' }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center gap-5">
            <p className="text-xs font-medium" style={{ color: 'var(--pf-muted)' }}>
              {fullName}
              {doc.personal.location ? ` · ${doc.personal.location}` : ''}
            </p>
            <h1
              className="text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight"
              style={{
                fontFamily: 'var(--pf-font-display)',
                color: 'var(--pf-text)',
                textWrap: 'balance',
              }}
            >
              {doc.personal.title || data.headline}
            </h1>
            <p className="text-base leading-relaxed max-w-lg" style={{ color: 'var(--pf-muted)' }}>
              {data.subheadline}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollTo('ux-projects')}
                className="h-11 px-6 text-sm font-semibold cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent-fg)',
                  borderRadius: 'var(--pf-radius-sm)',
                }}
              >
                {data.ctaPrimaryLabel || 'Voir mes projets'}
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

          <div className="lg:col-span-6">
            <div
              className="w-full h-full min-h-[340px] p-6 sm:p-8 flex items-center justify-center relative overflow-hidden"
              style={{
                borderRadius: 'var(--pf-radius)',
                backgroundColor: 'var(--pf-accent-soft)',
                border: '1px solid var(--pf-border)',
              }}
            >
              <div
                className="w-full max-w-xs aspect-[4/5] overflow-hidden relative flex items-center justify-center shadow-lg"
                style={{
                  borderRadius: 'var(--pf-radius)',
                  backgroundColor: 'var(--pf-surface)',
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
                    className="text-7xl font-bold"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                  >
                    {initials}
                  </span>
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
        </div>
      </section>

      {/* About & Skills Progress Meters */}
      {isSectionVisible(data, 'about') && (
        <section
          id="ux-about"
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
                  className="w-full aspect-[4/3] overflow-hidden flex items-center justify-center"
                  style={{
                    borderRadius: 'var(--pf-radius)',
                    backgroundColor: 'var(--pf-accent-soft)',
                    border: '1px solid var(--pf-border)',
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
                  className="text-2xl sm:text-3xl font-bold tracking-tight"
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
              <p className="text-base leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                {doc.personal.summary || data.subheadline}
              </p>

              {isSectionVisible(data, 'skills') && skills.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 pt-2">
                  {skills.map((sk) => {
                    const pct = Math.min(100, Math.max(20, Math.round((sk.level / 5) * 96)));
                    return (
                      <div key={sk.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span style={{ color: 'var(--pf-text)' }}>{sk.name}</span>
                          <span className="font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                            {pct}%
                          </span>
                        </div>
                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: 'var(--pf-border)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: 'var(--pf-accent)' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Services Grid */}
      {isSectionVisible(data, 'services') && services.length > 0 && (
        <section
          id="ux-services"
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

            <div className={`grid ${gridColsClass} gap-5`}>
              {services.map((srv) => (
                <article
                  key={srv.id}
                  className="p-6 space-y-3"
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius)',
                  }}
                >
                  <ServiceIcon icon={srv.icon} />
                  <h3
                    className="text-base font-bold pt-1"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                  >
                    {srv.title}
                  </h3>
                  <p className="text-sm leading-relaxed line-clamp-3" style={{ color: 'var(--pf-muted)' }}>
                    {srv.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Filterable Projects Gallery */}
      {isSectionVisible(data, 'projects') && (
        <section
          id="ux-projects"
          className="w-full"
          style={{
            paddingBlock: 'var(--pf-section-py)',
            borderTop: '1px solid var(--pf-border)',
          }}
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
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

            {categories.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => {
                  const active = cat === selectedCategory;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className="h-8 px-3.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                      style={{
                        borderRadius: 'var(--pf-radius-sm)',
                        backgroundColor: active ? 'var(--pf-accent)' : 'var(--pf-surface)',
                        color: active ? 'var(--pf-accent-fg)' : 'var(--pf-muted)',
                        border: active ? 'none' : '1px solid var(--pf-border)',
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredProjects.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--pf-muted)' }}>
                Aucun projet dans cette catégorie pour le moment.
              </p>
            ) : tokens.projectLayout === 'list' ? (
              <div className="divide-y" style={{ borderColor: 'var(--pf-border)' }}>
                {filteredProjects.map((proj, idx) => {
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
                      className="w-full py-5 grid grid-cols-1 md:grid-cols-12 gap-3 text-left items-baseline cursor-pointer group"
                      style={{ borderColor: 'var(--pf-border)' }}
                    >
                      <div className="md:col-span-3 text-xs" style={{ color: 'var(--pf-muted)' }}>
                        {meta?.category || 'Projet'}
                        {proj.period ? ` · ${proj.period}` : ''}
                      </div>
                      <div className="md:col-span-4 text-base font-bold group-hover:underline" style={{ fontFamily: 'var(--pf-font-display)' }}>
                        {proj.title}
                      </div>
                      <div className="md:col-span-5 text-sm line-clamp-2" style={{ color: 'var(--pf-muted)' }}>
                        {proj.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={`grid ${gridColsClass} gap-5`}>
                {filteredProjects.map((proj, idx) => {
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
                      className={`text-left overflow-hidden flex flex-col cursor-pointer group ${
                        isFeatured ? 'sm:col-span-2' : ''
                      }`}
                      style={{
                        backgroundColor: 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }}
                    >
                      <div
                        className={`w-full overflow-hidden flex items-center justify-center ${
                          isFeatured ? 'aspect-[21/10]' : 'aspect-[4/3]'
                        }`}
                        style={{ backgroundColor: 'var(--pf-accent-soft)' }}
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
                            className="text-3xl font-bold font-mono tabular-nums"
                            style={{ color: 'var(--pf-accent)' }}
                          >
                            0{idx + 1}
                          </span>
                        )}
                      </div>
                      <div className="p-5 space-y-1.5 flex-1">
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
                          className="text-base font-bold line-clamp-1"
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

      {extraSectionsSlot}

      {/* Clean Footer */}
      <footer
        id="pf-contact"
        className="w-full py-10 px-5 sm:px-8"
        style={{
          borderTop: '1px solid var(--pf-border)',
          backgroundColor: 'var(--pf-surface)',
        }}
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="font-bold" style={{ fontFamily: 'var(--pf-font-display)' }}>
            {fullName}
          </div>
          <div className="flex flex-wrap items-center gap-5" style={{ color: 'var(--pf-muted)' }}>
            {showContact && doc.personal.email && (
              <a
                href={`mailto:${doc.personal.email}`}
                className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                style={{ color: 'var(--pf-accent)' }}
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
