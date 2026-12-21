import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Mail,
  MapPin,
  Pencil,
  Phone,
} from 'lucide-react';
import { CVDocument, PortfolioData } from '../../types/wemantche';
import { ResolvedPortfolioThemeTokens } from '../../utils/portfolioSchema';
import {
  getImageById,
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

export function AgencyYellowPortfolio({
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
  const [activeServiceIdx, setActiveServiceIdx] = useState(0);
  const [testimonialIdx, setTestimonialIdx] = useState(0);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailSubmitted, setEmailSubmitted] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<LightboxProjectItem | null>(null);

  const fullName = doc.personal.fullName || 'Studio Créatif';
  const { first: brandFirst } = splitFullName(fullName);
  const initials = getInitials(fullName);

  const heroImg = getSlotImageUrl(data, doc, 'hero', { allowCvPhotoFallback: true });
  const editorial1 = getSlotImageUrl(data, doc, 'editorial-1', { allowAnyFallbackIndex: 1 });
  const editorial2 = getSlotImageUrl(data, doc, 'editorial-2', { allowAnyFallbackIndex: 2 });
  const ctaImg = getSlotImageUrl(data, doc, 'cta', {
    allowCvPhotoFallback: true,
    allowAnyFallbackIndex: 0,
  });

  const stats = data.stats.slice(0, 4);
  const services = data.services.slice(0, 6);
  const tickerItems =
    data.valuesTicker.length > 0 ? data.valuesTicker : ['Stratégie', 'Exécution', 'Impact'];

  const expertCards = useMemo(() => {
    if (data.experts.length > 0) {
      return data.experts.slice(0, 6).map((exp) => ({
        id: exp.id,
        name: exp.name,
        role: exp.role,
        bio: exp.bio,
        img: getImageById(data, exp.imageId)?.url || null,
      }));
    }
    return (doc.experiences || []).slice(0, 6).map((exp) => ({
      id: exp.id,
      name: exp.company,
      role: exp.role,
      bio: `${exp.period}${exp.description ? ` — ${exp.description.slice(0, 120)}` : ''}`,
      img: null,
    }));
  }, [data, doc.experiences]);

  const testimonials = useMemo(() => {
    if (data.testimonials.length > 0) return data.testimonials;
    return (doc.achievements || []).slice(0, 4).map((ach, i) => ({
      id: `ach-${i}`,
      author: `Réalisation ${i + 1}`,
      role: doc.personal.title || 'Résultat clé',
      company: fullName,
      quote: ach,
      rating: 5,
    }));
  }, [data.testimonials, doc.achievements, doc.personal.title, fullName]);

  const activeTestimonial =
    testimonials.length > 0 ? testimonials[testimonialIdx % testimonials.length] : null;
  const secondTestimonial =
    testimonials.length > 1 ? testimonials[(testimonialIdx + 1) % testimonials.length] : null;

  const projects = doc.projects || [];
  const linkedinUrl = safeExternalUrl(data.socialLinks.linkedin || doc.personal.linkedin);
  const websiteUrl = safeExternalUrl(data.socialLinks.website || doc.personal.website);
  const githubUrl = safeExternalUrl(data.socialLinks.github);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCtaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailDraft.trim()) return;
    setEmailSubmitted(true);
    setEmailDraft('');
    window.setTimeout(() => setEmailSubmitted(false), 3500);
  };

  const gridColsClass =
    tokens.projectLayout === 'bento' && projects.length === 3
      ? 'grid-cols-1 md:grid-cols-2'
      : tokens.gridColumns === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  const statsMeta = getSectionMeta(data, 'stats', 'Repères clés');
  const aboutMeta = getSectionMeta(data, 'about', 'À propos');
  const servicesMeta = getSectionMeta(data, 'services', 'Services');
  const projectsMeta = getSectionMeta(data, 'projects', 'Projets sélectionnés');
  const teamMeta = getSectionMeta(
    data,
    'team',
    data.experts.length > 0 ? 'Équipe & Références' : 'Parcours récent'
  );
  const tstMeta = getSectionMeta(data, 'testimonials', 'Témoignages');
  const safeServiceIdx = services.length > 0 ? Math.min(activeServiceIdx, services.length - 1) : 0;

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
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#ay-hero"
            className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
          >
            {brandFirst}
            <span style={{ color: 'var(--pf-accent)' }}>.</span>
          </a>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            style={{ color: 'var(--pf-muted)' }}
          >
            <button type="button" onClick={() => scrollTo('ay-impact')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              À propos
            </button>
            <button type="button" onClick={() => scrollTo('ay-services')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
              Services
            </button>
            {projects.length > 0 && (
              <button type="button" onClick={() => scrollTo('ay-projects')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
                Projets
              </button>
            )}
            <button type="button" onClick={() => scrollTo('ay-experts')} className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer">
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

      {/* Split Editorial Hero */}
      <section
        id="ay-hero"
        className="max-w-6xl mx-auto px-5 sm:px-8"
        style={{ paddingBlock: 'var(--pf-section-py)' }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              {data.badgeLabel && (
                <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--pf-muted)' }}>
                  {data.badgeLabel}
                </p>
              )}
              <h1
                className="text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight leading-[1.06]"
                style={{
                  fontFamily: 'var(--pf-font-display)',
                  color: 'var(--pf-text)',
                  textWrap: 'balance',
                }}
              >
                {data.headline}
              </h1>
              <p
                className="text-base sm:text-lg leading-relaxed max-w-xl"
                style={{ color: 'var(--pf-muted)' }}
              >
                {data.subheadline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollTo('pf-contact')}
                className="h-11 px-6 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent-fg)',
                  borderRadius: 'var(--pf-radius-sm)',
                }}
              >
                <span>{data.ctaPrimaryLabel || 'Démarrer un échange'}</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => scrollTo(projects.length > 0 ? 'ay-projects' : 'ay-services')}
                className="h-11 px-6 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                style={{
                  border: '1px solid var(--pf-border)',
                  color: 'var(--pf-text)',
                  borderRadius: 'var(--pf-radius-sm)',
                }}
              >
                <span>{data.ctaSecondaryLabel || 'Voir les projets'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <div
              className="w-full h-full min-h-[340px] lg:min-h-[420px] overflow-hidden relative"
              style={{
                borderRadius: 'var(--pf-radius)',
                border: '1px solid var(--pf-border)',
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
                <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center gap-3">
                  <span
                    className="text-7xl font-bold tracking-tight"
                    style={{ color: 'var(--pf-accent)', fontFamily: 'var(--pf-font-display)' }}
                  >
                    {initials}
                  </span>
                  <span className="text-sm font-medium" style={{ color: 'var(--pf-muted)' }}>
                    {fullName}
                  </span>
                </div>
              )}
              {heroImg && data.availabilityText && (
                <div
                  className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white"
                >
                  <div className="text-sm font-semibold">{fullName}</div>
                  <div className="text-xs text-white/80">{data.availabilityText}</div>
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

      {/* Full-Width Key Metrics Strip */}
      {isSectionVisible(data, 'stats') && stats.length > 0 && (
        <section
          className="w-full"
          style={{
            borderTop: '1px solid var(--pf-border)',
            borderBottom: '1px solid var(--pf-border)',
            backgroundColor: 'var(--pf-surface)',
          }}
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 flex flex-col gap-4">
            {editMode && (
              <div className="flex justify-end">
                <EditChip
                  editMode={editMode}
                  onClick={() => onSelectSection?.(statsMeta.id)}
                  label={statsMeta.title}
                />
              </div>
            )}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {stats.map((st) => (
                <div key={st.id} className="space-y-1">
                  <div
                    className="text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight"
                    style={{ color: 'var(--pf-text)' }}
                  >
                    {st.value}
                  </div>
                  <div className="text-xs sm:text-sm" style={{ color: 'var(--pf-muted)' }}>
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Editorial About Split + Visual Pair */}
      {isSectionVisible(data, 'about') && (
        <section
          id="ay-impact"
          className="max-w-6xl mx-auto px-5 sm:px-8 space-y-10"
          style={{ paddingBlock: 'var(--pf-section-py)' }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight"
                  style={{ fontFamily: 'var(--pf-font-display)', textWrap: 'balance' }}
                >
                  {aboutMeta.title}
                </h2>
                <EditChip
                  editMode={editMode}
                  onClick={() => onSelectSection?.(aboutMeta.id)}
                  label={aboutMeta.title}
                />
              </div>
              <p className="text-sm" style={{ color: 'var(--pf-muted)' }}>
                {aboutMeta.subtitle || data.quoteText}
              </p>
            </div>
            <div className="lg:col-span-7 space-y-4">
              <p
                className="text-base sm:text-lg leading-relaxed"
                style={{ color: 'var(--pf-text)' }}
              >
                {doc.personal.summary || data.subheadline}
              </p>
              <div
                className="text-xs flex flex-wrap items-center gap-x-3 gap-y-1"
                style={{ color: 'var(--pf-muted)' }}
              >
                {tickerItems.map((val, idx) => (
                  <React.Fragment key={`${val}-${idx}`}>
                    <span>{val}</span>
                    {idx < tickerItems.length - 1 && <span aria-hidden="true">·</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          {(editorial1 || editorial2) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[editorial1, editorial2]
                .filter((src): src is string => Boolean(src))
                .map((src, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() =>
                      setLightboxItem({
                        title: i === 0 ? 'Atelier & conception' : 'Exécution & livrables',
                        description: data.quoteText,
                        imageUrl: src,
                      })
                    }
                    className="overflow-hidden aspect-[16/10] cursor-pointer group"
                    style={{
                      borderRadius: 'var(--pf-radius)',
                      border: '1px solid var(--pf-border)',
                    }}
                  >
                    <img
                      src={src}
                      alt={i === 0 ? 'Aperçu de travail 1' : 'Aperçu de travail 2'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>
                ))}
            </div>
          )}
        </section>
      )}

      {/* Services Interactive Split */}
      {isSectionVisible(data, 'services') && services.length > 0 && (
        <section
          id="ay-services"
          className="w-full"
          style={{
            paddingBlock: 'var(--pf-section-py)',
            borderTop: '1px solid var(--pf-border)',
          }}
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-10">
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 divide-y" style={{ borderColor: 'var(--pf-border)' }}>
                {services.map((srv, idx) => {
                  const isActive = idx === safeServiceIdx;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => setActiveServiceIdx(idx)}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer transition-opacity hover:opacity-100"
                      style={{
                        borderColor: 'var(--pf-border)',
                        opacity: isActive ? 1 : 0.65,
                      }}
                    >
                      <div className="flex items-baseline gap-4 min-w-0">
                        <span
                          className="text-xs font-mono tabular-nums shrink-0"
                          style={{ color: isActive ? 'var(--pf-accent)' : 'var(--pf-muted)' }}
                        >
                          0{idx + 1}.
                        </span>
                        <span
                          className="text-base sm:text-lg font-semibold truncate"
                          style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                        >
                          {srv.title}
                        </span>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="shrink-0"
                        style={{ color: isActive ? 'var(--pf-accent)' : 'var(--pf-muted)' }}
                      />
                    </button>
                  );
                })}
              </div>

              {services[safeServiceIdx] && (
                <div
                  className="lg:col-span-7 p-7 sm:p-10 space-y-6"
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius)',
                  }}
                >
                  <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                    0{safeServiceIdx + 1} / 0{services.length}
                  </div>
                  <h3
                    className="text-2xl sm:text-3xl font-bold tracking-tight"
                    style={{ fontFamily: 'var(--pf-font-display)' }}
                  >
                    {services[safeServiceIdx].title}
                  </h3>
                  <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                    {services[safeServiceIdx].description}
                  </p>
                  {services[safeServiceIdx].tags.length > 0 && (
                    <div
                      className="pt-4 text-xs flex flex-wrap gap-x-2.5 gap-y-1"
                      style={{
                        borderTop: '1px solid var(--pf-border)',
                        color: 'var(--pf-text)',
                      }}
                    >
                      {services[safeServiceIdx].tags.map((t, i) => (
                        <React.Fragment key={`${t}-${i}`}>
                          <span>{t}</span>
                          {i < services[safeServiceIdx].tags.length - 1 && (
                            <span style={{ color: 'var(--pf-muted)' }} aria-hidden="true">·</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Selected Projects (Bento / Grid / List) */}
      {isSectionVisible(data, 'projects') && projects.length > 0 && (
        <section
          id="ay-projects"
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
                      <div className="md:col-span-4 text-lg font-semibold group-hover:underline" style={{ fontFamily: 'var(--pf-font-display)' }}>
                        {proj.title}
                      </div>
                      <div className="md:col-span-5 text-sm line-clamp-2" style={{ color: 'var(--pf-muted)' }}>
                        {meta?.category ? `${meta.category} · ` : ''}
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
              <div className={`grid ${gridColsClass} gap-5`}>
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
                      className={`text-left overflow-hidden flex flex-col cursor-pointer group transition-transform duration-200 hover:-translate-y-0.5 ${
                        isFeatured ? 'md:col-span-2' : ''
                      }`}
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
                            className="text-4xl font-bold font-mono tabular-nums"
                            style={{ color: 'var(--pf-accent)' }}
                          >
                            0{idx + 1}
                          </span>
                        )}
                      </div>
                      <div className="p-5 sm:p-6 space-y-2 flex-1 flex flex-col">
                        <div
                          className="text-xs flex items-center gap-2"
                          style={{ color: 'var(--pf-muted)' }}
                        >
                          <span>{meta?.category || 'Projet'}</span>
                          {proj.period && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{proj.period}</span>
                            </>
                          )}
                        </div>
                        <h3
                          className="text-lg font-bold tracking-tight line-clamp-1"
                          style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                        >
                          {proj.title}
                        </h3>
                        <p className="text-sm line-clamp-2 flex-1" style={{ color: 'var(--pf-muted)' }}>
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

      {/* Team / Experience Cards */}
      {isSectionVisible(data, 'team') && expertCards.length > 0 && (
        <section
          id="ay-experts"
          className="w-full"
          style={{
            paddingBlock: 'var(--pf-section-py)',
            borderTop: '1px solid var(--pf-border)',
          }}
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex items-end justify-between gap-4">
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ fontFamily: 'var(--pf-font-display)' }}
              >
                {teamMeta.title}
              </h2>
              <EditChip
                editMode={editMode}
                onClick={() => onSelectSection?.(teamMeta.id)}
                label={teamMeta.title}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {expertCards.map((card) => (
                <article
                  key={card.id}
                  className="p-6 space-y-3"
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    {card.img ? (
                      <img
                        src={card.img}
                        alt={card.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div
                        className="w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: 'var(--pf-accent)',
                          color: 'var(--pf-accent-fg)',
                        }}
                      >
                        {getInitials(card.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div
                        className="text-sm font-bold truncate"
                        style={{ fontFamily: 'var(--pf-font-display)' }}
                      >
                        {card.name}
                      </div>
                      <div className="text-xs truncate" style={{ color: 'var(--pf-muted)' }}>
                        {card.role}
                      </div>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed line-clamp-3" style={{ color: 'var(--pf-muted)' }}>
                    {card.bio}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Testimonials */}
      {isSectionVisible(data, 'testimonials') && activeTestimonial && (
        <section
          className="w-full"
          style={{
            paddingBlock: 'var(--pf-section-py)',
            borderTop: '1px solid var(--pf-border)',
          }}
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex items-center justify-between gap-4">
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ fontFamily: 'var(--pf-font-display)' }}
              >
                {tstMeta.title}
              </h2>
              <div className="flex items-center gap-2">
                <EditChip
                  editMode={editMode}
                  onClick={() => onSelectSection?.(tstMeta.id)}
                  label={tstMeta.title}
                />
                {testimonials.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setTestimonialIdx((i) => (i - 1 + testimonials.length) % testimonials.length)
                      }
                      className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                      style={{ border: '1px solid var(--pf-border)', color: 'var(--pf-text)' }}
                      aria-label="Témoignage précédent"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestimonialIdx((i) => (i + 1) % testimonials.length)}
                      className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                      style={{ border: '1px solid var(--pf-border)', color: 'var(--pf-text)' }}
                      aria-label="Témoignage suivant"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[activeTestimonial, secondTestimonial]
                .filter((x): x is NonNullable<typeof x> => Boolean(x))
                .map((item) => (
                  <blockquote
                    key={item.id}
                    className="p-7 space-y-5"
                    style={{
                      backgroundColor: 'var(--pf-surface)',
                      border: '1px solid var(--pf-border)',
                      borderRadius: 'var(--pf-radius)',
                    }}
                  >
                    <p
                      className="text-base sm:text-lg leading-relaxed"
                      style={{ color: 'var(--pf-text)' }}
                    >
                      « {item.quote} »
                    </p>
                    <footer className="text-xs flex items-center gap-2" style={{ color: 'var(--pf-muted)' }}>
                      <strong className="font-semibold" style={{ color: 'var(--pf-text)' }}>
                        {item.author}
                      </strong>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.role}
                        {item.company ? `, ${item.company}` : ''}
                      </span>
                    </footer>
                  </blockquote>
                ))}
            </div>
          </div>
        </section>
      )}

      {extraSectionsSlot}

      {/* Contact Band */}
      <footer
        id="pf-contact"
        className="w-full"
        style={{
          paddingBlock: 'var(--pf-section-py)',
          borderTop: '1px solid var(--pf-border)',
          backgroundColor: 'var(--pf-surface)',
        }}
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <h2
                className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight"
                style={{ fontFamily: 'var(--pf-font-display)', textWrap: 'balance' }}
              >
                {data.quoteText || 'Parlons de votre prochain projet.'}
              </h2>
              <form
                onSubmit={handleCtaSubmit}
                className="flex flex-col sm:flex-row gap-2.5 max-w-md pt-1"
              >
                <input
                  type="email"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="Votre adresse e-mail"
                  className="flex-1 h-11 px-4 text-sm focus:outline-none"
                  style={{
                    backgroundColor: 'var(--pf-bg)',
                    color: 'var(--pf-text)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                />
                <button
                  type="submit"
                  className="h-11 px-5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  {emailSubmitted ? (
                    <>
                      <Check size={14} />
                      <span>Envoyé</span>
                    </>
                  ) : (
                    <span>Prendre contact</span>
                  )}
                </button>
              </form>
              {emailSubmitted && (
                <p className="text-xs" style={{ color: 'var(--pf-accent)' }}>
                  Merci. Vous pouvez aussi écrire directement via les coordonnées ci-dessous.
                </p>
              )}
            </div>

            {ctaImg && (
              <div className="lg:col-span-4 flex lg:justify-end">
                <div
                  className="w-40 h-40 overflow-hidden"
                  style={{
                    borderRadius: 'var(--pf-radius)',
                    border: '1px solid var(--pf-border)',
                  }}
                >
                  <img
                    src={ctaImg}
                    alt={fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
            )}
          </div>

          <div
            className="pt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs"
            style={{ borderTop: '1px solid var(--pf-border)', color: 'var(--pf-muted)' }}
          >
            <div className="space-y-1.5">
              <div className="font-semibold" style={{ color: 'var(--pf-text)' }}>
                {fullName}
              </div>
              {doc.personal.location && (
                <div className="flex items-center gap-1.5">
                  <MapPin size={12} />
                  <span>{doc.personal.location}</span>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              {showContact && doc.personal.email && (
                <a
                  href={`mailto:${doc.personal.email}`}
                  className="flex items-center gap-1.5 hover:underline"
                  style={{ color: 'var(--pf-text)' }}
                >
                  <Mail size={12} />
                  <span>{doc.personal.email}</span>
                </a>
              )}
              {showContact && doc.personal.phone && (
                <div className="flex items-center gap-1.5">
                  <Phone size={12} />
                  <span>{doc.personal.phone}</span>
                </div>
              )}
            </div>
            <div className="flex items-center sm:justify-end gap-5">
              {linkedinUrl && (
                <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="hover:underline font-medium" style={{ color: 'var(--pf-text)' }}>
                  LinkedIn
                </a>
              )}
              {githubUrl && (
                <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="hover:underline font-medium" style={{ color: 'var(--pf-text)' }}>
                  GitHub
                </a>
              )}
              {websiteUrl && (
                <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="hover:underline font-medium" style={{ color: 'var(--pf-text)' }}>
                  Site web
                </a>
              )}
            </div>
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
