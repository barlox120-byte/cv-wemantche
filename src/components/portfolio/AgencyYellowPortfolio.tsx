import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Check,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Star,
} from 'lucide-react';
import { CVDocument, PortfolioData } from '../../types/wemantche';
import {
  getImageById,
  getInitials,
  getProjectImageUrl,
  getSlotImageUrl,
  safeExternalUrl,
  splitFullName,
} from '../../utils/portfolioHelpers';
import { LightboxProjectItem, PortfolioLightbox } from './PortfolioLightbox';

interface Props {
  doc: CVDocument;
  data: PortfolioData;
  showContact: boolean;
}

function YellowAsterisk({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden="true">
      <rect x="27" y="4" width="10" height="56" rx="5" />
      <rect x="4" y="27" width="56" height="10" rx="5" />
      <rect x="27" y="4" width="10" height="56" rx="5" transform="rotate(45 32 32)" />
      <rect x="27" y="4" width="10" height="56" rx="5" transform="rotate(-45 32 32)" />
    </svg>
  );
}

export function AgencyYellowPortfolio({ doc, data, showContact }: Props) {
  const [activeServiceIdx, setActiveServiceIdx] = useState(0);
  const [testimonialIdx, setTestimonialIdx] = useState(0);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailSubmitted, setEmailSubmitted] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<LightboxProjectItem | null>(null);

  const fullName = doc.personal.fullName || 'Creative Studio';
  const { first: brandFirst, rest: brandRest } = splitFullName(fullName);
  const initials = getInitials(fullName);

  const heroImg = getSlotImageUrl(data, doc, 'hero', { allowCvPhotoFallback: true });
  const editorial1 = getSlotImageUrl(data, doc, 'editorial-1', { allowAnyFallbackIndex: 1 });
  const editorial2 = getSlotImageUrl(data, doc, 'editorial-2', { allowAnyFallbackIndex: 2 });
  const serviceImg = getSlotImageUrl(data, doc, 'services', { allowAnyFallbackIndex: 3 });
  const ctaImg = getSlotImageUrl(data, doc, 'cta', {
    allowCvPhotoFallback: true,
    allowAnyFallbackIndex: 0,
  });

  const stats = data.stats.slice(0, 4);
  const services = data.services.slice(0, 4);
  const tickerItems = data.valuesTicker.length > 0 ? data.valuesTicker : ['Créativité', 'Excellence', 'Fiabilité'];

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
      bio: `${exp.period}${exp.description ? ` — ${exp.description.slice(0, 90)}` : ''}`,
      img: null,
    }));
  }, [data, doc.experiences]);

  const testimonials = useMemo(() => {
    if (data.testimonials.length > 0) return data.testimonials;
    const fallbackItems = (doc.achievements || []).slice(0, 3).map((ach, i) => ({
      id: `ach-${i}`,
      author: `Réalisation ${i + 1}`,
      role: doc.personal.title || 'Résultat clé',
      company: fullName,
      quote: ach,
      rating: 5,
    }));
    return fallbackItems;
  }, [data.testimonials, doc.achievements, doc.personal.title, fullName]);

  const visibleTestimonials = testimonials.length > 0 ? testimonials : [];
  const activeTestimonial =
    visibleTestimonials.length > 0
      ? visibleTestimonials[testimonialIdx % visibleTestimonials.length]
      : null;
  const secondTestimonial =
    visibleTestimonials.length > 1
      ? visibleTestimonials[(testimonialIdx + 1) % visibleTestimonials.length]
      : null;

  const projects = doc.projects || [];
  const yearsStat = stats[0]?.value || '5+';

  const scrollToSection = (id: string) => {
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

  const linkedinUrl = safeExternalUrl(data.socialLinks.linkedin || doc.personal.linkedin);
  const websiteUrl = safeExternalUrl(data.socialLinks.website || doc.personal.website);

  return (
    <div
      className="min-h-screen bg-[#0D0E0D] text-white overflow-x-clip"
      style={{ fontFamily: "'Plus Jakarta Sans', 'DM Sans', sans-serif" }}
    >
      {/* Curved White Hero Section */}
      <section className="relative bg-white text-[#0D0E0D] rounded-b-[40px] sm:rounded-b-[64px] pt-5 sm:pt-7 pb-0 overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          {/* Floating Black Pill Navigation */}
          <nav
            aria-label="Navigation principale du portfolio"
            className="bg-[#0D0E0D] text-white rounded-full px-4 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-4 shadow-lg"
          >
            <div className="hidden md:flex items-center gap-5 text-xs font-medium text-slate-300">
              <button
                type="button"
                onClick={() => scrollToSection('ay-hero')}
                className="whitespace-nowrap shrink-0 hover:text-[#F6D91A] transition-colors cursor-pointer"
              >
                Accueil
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('ay-impact')}
                className="whitespace-nowrap shrink-0 hover:text-[#F6D91A] transition-colors cursor-pointer"
              >
                À propos
              </button>
            </div>

            <div className="font-extrabold text-sm sm:text-base tracking-tight whitespace-nowrap shrink-0">
              {brandFirst}
              {brandRest && <span className="text-[#F6D91A]">.</span>}
            </div>

            <div className="flex items-center gap-4 sm:gap-5 text-xs font-medium text-slate-300">
              <button
                type="button"
                onClick={() => scrollToSection('ay-services')}
                className="whitespace-nowrap shrink-0 hover:text-[#F6D91A] transition-colors cursor-pointer"
              >
                Services
              </button>
              {projects.length > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToSection('ay-projects')}
                  className="hidden sm:inline whitespace-nowrap shrink-0 hover:text-[#F6D91A] transition-colors cursor-pointer"
                >
                  Projets
                </button>
              )}
              <button
                type="button"
                onClick={() => scrollToSection('ay-contact')}
                className="whitespace-nowrap shrink-0 hover:text-[#F6D91A] transition-colors cursor-pointer"
              >
                Contact
              </button>
            </div>
          </nav>

          {/* Hero Title with Yellow Asterisk */}
          <div id="ay-hero" className="relative pt-10 sm:pt-14 text-center">
            <YellowAsterisk className="hidden sm:block w-11 h-11 text-[#F6D91A] absolute left-2 top-8 animate-[spin_28s_linear_infinite]" />
            <h1 className="text-3xl sm:text-5xl md:text-[52px] font-extrabold tracking-tight leading-[1.08] text-[#0D0E0D] max-w-3xl mx-auto">
              {data.headline}
            </h1>
          </div>

          {/* Asymmetric Hero Stage: Summary | Portrait | Years Badge */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end pt-6 sm:pt-8">
            <div className="md:col-span-4 pb-6 md:pb-14 space-y-4 text-center md:text-left">
              <p className="text-xs sm:text-sm text-[#3F3F46] leading-relaxed line-clamp-4">
                {data.subheadline}
              </p>
              <button
                type="button"
                onClick={() => scrollToSection('ay-services')}
                className="h-9 px-5 rounded-full border border-[#0D0E0D] text-[#0D0E0D] text-xs font-bold hover:bg-[#0D0E0D] hover:text-white transition-colors cursor-pointer"
              >
                En savoir plus
              </button>
            </div>

            <div className="md:col-span-4 relative flex justify-center">
              <div className="relative w-60 sm:w-68 h-72 sm:h-80 rounded-t-[36px] overflow-hidden bg-gradient-to-b from-[#F4F4F5] to-[#E4E4E7] flex items-end justify-center">
                {heroImg ? (
                  <img
                    src={heroImg}
                    alt={fullName}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1A1C1A] to-[#0D0E0D] text-[#F6D91A]">
                    <span className="text-6xl font-extrabold tracking-tight">{initials}</span>
                    <span className="text-xs text-white/70 mt-2 font-medium">{fullName}</span>
                  </div>
                )}
              </div>

              {/* Overlapping Dual Pills at Bottom of Portrait */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center bg-[#0D0E0D]/85 backdrop-blur-xs p-1 rounded-full border border-white/15 shadow-xl whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => scrollToSection('ay-contact')}
                  className="h-8 px-4 rounded-full bg-[#F6D91A] text-[#0D0E0D] text-xs font-bold hover:brightness-95 transition-all cursor-pointer"
                >
                  {data.ctaPrimaryLabel || 'Démarrer un projet'}
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('ay-projects')}
                  className="h-8 px-4 rounded-full text-white text-xs font-semibold hover:text-[#F6D91A] transition-colors cursor-pointer"
                >
                  {data.ctaSecondaryLabel || 'Voir mes travaux'}
                </button>
              </div>
            </div>

            <div className="md:col-span-4 pb-8 md:pb-16 flex flex-col items-center md:items-end text-center md:text-right gap-1">
              <div className="flex items-center gap-0.5 text-[#F6D91A]">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} size={15} fill="currentColor" />
                ))}
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-[#0D0E0D] font-mono tabular-nums">
                {yearsStat}
              </div>
              <div className="text-xs text-[#52525B] font-medium">
                {stats[0]?.label || 'Années d’expérience'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dark Body Container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-16 sm:space-y-20 py-12 sm:py-16">
        {/* KPI Rounded Charcoal Strip */}
        <section className="space-y-4 text-center">
          <div className="rounded-full bg-[#242624] border border-white/10 px-6 py-5 sm:py-6 grid grid-cols-2 sm:grid-cols-4 gap-6">
            {stats.map((st) => (
              <div key={st.id} className="space-y-0.5">
                <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono tabular-nums">
                  {st.value}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-400">{st.label}</div>
              </div>
            ))}
          </div>
          <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
            Des résultats concrets au service d’organisations, d’équipes produit et d’entrepreneurs.
          </p>
        </section>

        {/* Turning Ideas into Impact Split */}
        <section id="ay-impact" className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-6 relative">
              <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                Transformer les idées en{' '}
                <span className="text-[#F6D91A]">réalisations durables</span>
              </h2>
            </div>
            <div className="md:col-span-6 text-xs sm:text-sm text-slate-300 leading-relaxed space-y-3">
              <p>{doc.personal.summary || data.subheadline}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { img: editorial1, label: 'Stratégie & Conception', sub: 'De la vision au livrable' },
              { img: editorial2, label: 'Exécution & Qualité', sub: 'Suivi rigoureux et impact' },
            ].map((card, i) => (
              <div
                key={i}
                onClick={() =>
                  card.img &&
                  setLightboxItem({
                    title: card.label,
                    description: card.sub,
                    imageUrl: card.img,
                  })
                }
                className={`relative rounded-2xl overflow-hidden border border-white/10 aspect-[16/10] bg-[#181A18] ${
                  card.img ? 'cursor-pointer group' : ''
                }`}
              >
                {card.img ? (
                  <img
                    src={card.img}
                    alt={card.label}
                    className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col justify-between p-6 bg-gradient-to-br from-[#232522] to-[#121311]">
                    <YellowAsterisk className="w-8 h-8 text-[#F6D91A]/80" />
                    <div>
                      <div className="text-lg font-bold text-white">{card.label}</div>
                      <div className="text-xs text-slate-400">{card.sub}</div>
                    </div>
                  </div>
                )}
                {i === 0 && (
                  <Sparkles
                    size={22}
                    className="absolute top-3 left-3 text-[#F6D91A] drop-shadow"
                  />
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Our Services Card */}
        <section
          id="ay-services"
          className="relative rounded-3xl bg-gradient-to-br from-[#20211D] via-[#171815] to-[#23210D] border border-white/10 p-6 sm:p-10 space-y-6 overflow-hidden"
        >
          <YellowAsterisk className="w-20 h-20 text-[#F6D91A] absolute -top-5 -right-5 opacity-95" />

          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold flex items-center flex-wrap gap-2">
              <span>Mes</span>
              <span className="bg-[#F6D91A] text-[#0D0E0D] px-2.5 py-0.5 rounded-md">
                Services
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-md pt-1">
              {services[activeServiceIdx]?.description ||
                'Des prestations claires pour faire progresser vos produits et projets.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-5 space-y-2.5">
              {services.map((srv, idx) => {
                const isActive = idx === activeServiceIdx;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setActiveServiceIdx(idx)}
                    className={`w-full text-left flex items-center gap-3 px-4 py-3 rounded-full border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#0D0E0D] border-[#F6D91A] text-white'
                        : 'bg-[#121311]/70 border-white/10 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold font-mono shrink-0 ${
                        isActive ? 'bg-[#F6D91A] text-[#0D0E0D]' : 'bg-white/10 text-[#F6D91A]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold truncate">{srv.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-4 rounded-2xl overflow-hidden bg-[#121311] border border-white/10 min-h-[200px] flex items-center justify-center">
              {serviceImg ? (
                <img
                  src={serviceImg}
                  alt={services[activeServiceIdx]?.title || 'Services'}
                  className="w-full h-full object-cover grayscale"
                />
              ) : (
                <div className="p-6 text-center space-y-2">
                  <YellowAsterisk className="w-10 h-10 text-[#F6D91A] mx-auto" />
                  <div className="text-sm font-bold text-white">
                    {services[activeServiceIdx]?.title}
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {(services[activeServiceIdx]?.tags || []).map((t, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded bg-white/10 text-[#F6D91A]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-3 flex flex-col justify-between gap-3">
              <button
                type="button"
                onClick={() => scrollToSection('ay-experts')}
                className="flex-1 rounded-2xl bg-[#2A2C27] hover:bg-[#34362F] border border-white/10 p-4 flex items-end justify-between text-left cursor-pointer transition-colors"
              >
                <span className="text-sm font-bold leading-snug text-white">
                  Voir les
                  <br />
                  experts
                </span>
                <span className="w-8 h-8 rounded-full bg-white text-[#0D0E0D] flex items-center justify-center shrink-0">
                  <ArrowRight size={15} />
                </span>
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('ay-projects')}
                className="flex-1 rounded-2xl bg-[#F6D91A] hover:brightness-95 text-[#0D0E0D] p-4 flex items-end justify-between text-left cursor-pointer transition-all"
              >
                <span className="text-sm font-extrabold leading-snug">
                  Voir les
                  <br />
                  projets
                </span>
                <span className="w-8 h-8 rounded-full bg-[#0D0E0D] text-[#F6D91A] flex items-center justify-center shrink-0">
                  <ArrowRight size={15} />
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Value Ticker */}
        <section className="py-4 border-y border-white/10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {tickerItems.map((val, idx) => (
            <React.Fragment key={`${val}-${idx}`}>
              <span className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                {val}
              </span>
              {idx < tickerItems.length - 1 && (
                <Sparkles size={18} className="text-[#F6D91A] shrink-0" />
              )}
            </React.Fragment>
          ))}
        </section>

        {/* Projects Showcase (when user has projects) */}
        {projects.length > 0 && (
          <section id="ay-projects" className="space-y-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold flex items-center flex-wrap gap-2">
              <span>Projets</span>
              <span className="bg-[#F6D91A] text-[#0D0E0D] px-2.5 py-0.5 rounded-md">
                Récents
              </span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                    className="text-left rounded-2xl bg-[#161816] border border-white/10 hover:border-[#F6D91A]/60 overflow-hidden transition-colors cursor-pointer group flex flex-col"
                  >
                    <div className="aspect-[16/10] w-full bg-[#222422] overflow-hidden flex items-center justify-center">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={proj.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <YellowAsterisk className="w-10 h-10 text-[#F6D91A]/60" />
                      )}
                    </div>
                    <div className="p-4 space-y-1.5 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#F6D91A]">
                          {meta?.category || 'Projet'}
                        </span>
                        {proj.period && (
                          <span className="text-[10px] font-mono text-slate-400">
                            {proj.period}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-white line-clamp-1">{proj.title}</h3>
                      <p className="text-xs text-slate-400 line-clamp-2">{proj.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Experts / Collaborators 3x2 White Grid */}
        {expertCards.length > 0 && (
          <section id="ay-experts" className="space-y-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold flex items-center flex-wrap gap-2">
              <span>{data.experts.length > 0 ? 'Équipe &' : 'Parcours &'}</span>
              <span className="bg-[#F6D91A] text-[#0D0E0D] px-2.5 py-0.5 rounded-md">
                {data.experts.length > 0 ? 'Experts' : 'Expériences'}
              </span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-3xl bg-[#181A18] border border-white/10 p-4 sm:p-6">
              {expertCards.map((card) => (
                <div
                  key={card.id}
                  className="rounded-2xl bg-white text-[#0D0E0D] p-4 space-y-2.5 flex flex-col"
                >
                  <div className="flex items-center gap-3">
                    {card.img ? (
                      <img
                        src={card.img}
                        alt={card.name}
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#0D0E0D] text-[#F6D91A] flex items-center justify-center text-xs font-extrabold shrink-0">
                        {getInitials(card.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate">{card.name}</div>
                      <div className="text-[11px] text-[#52525B] truncate">{card.role}</div>
                    </div>
                  </div>
                  <p className="text-xs text-[#3F3F46] leading-relaxed line-clamp-3">
                    {card.bio}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Testimonials Carousel */}
        {activeTestimonial && (
          <section className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[activeTestimonial, secondTestimonial]
                .filter((x): x is NonNullable<typeof x> => Boolean(x))
                .map((item) => {
                  const avatarUrl = getImageById(
                    data,
                    'imageId' in item ? (item.imageId as string | undefined) : undefined
                  )?.url;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#1A1C1A] border border-white/10 p-6 space-y-4"
                    >
                      <div className="flex items-center gap-3">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={item.author}
                            className="w-11 h-11 rounded-full object-cover border-2 border-[#F6D91A]"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-[#F6D91A]/15 border border-[#F6D91A] text-[#F6D91A] flex items-center justify-center text-sm font-extrabold">
                            {getInitials(item.author)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">
                            {item.author}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {item.role}
                            {item.company ? ` · ${item.company}` : ''}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        « {item.quote} »
                      </p>
                    </div>
                  );
                })}
            </div>
            {visibleTestimonials.length > 1 && (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTestimonialIdx(
                      (i) => (i - 1 + visibleTestimonials.length) % visibleTestimonials.length
                    )
                  }
                  className="w-9 h-9 rounded-full bg-white text-[#0D0E0D] hover:bg-[#F6D91A] flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Témoignage précédent"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTestimonialIdx((i) => (i + 1) % visibleTestimonials.length)
                  }
                  className="w-9 h-9 rounded-full bg-white text-[#0D0E0D] hover:bg-[#F6D91A] flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Témoignage suivant"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </section>
        )}

        {/* CTA Banner */}
        <section
          id="ay-contact"
          className="grid grid-cols-1 md:grid-cols-12 gap-8 items-end pt-4"
        >
          <div className="md:col-span-7 space-y-4 pb-6">
            <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
              Prêt à propulser
              <br />
              votre projet ?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-md">
              Que vous prépariez un lancement ou un recrutement, échangeons dès aujourd’hui sur vos objectifs.
            </p>
            <form
              onSubmit={handleCtaSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-md bg-[#232523] p-1.5 rounded-full border border-white/10"
            >
              <input
                type="email"
                value={emailDraft}
                onChange={(e) => setEmailDraft(e.target.value)}
                placeholder="Votre adresse e-mail"
                className="flex-1 bg-transparent px-4 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 px-5 rounded-full bg-[#F6D91A] hover:brightness-95 text-[#0D0E0D] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all"
              >
                {emailSubmitted ? (
                  <span className="inline-flex items-center gap-1">
                    <Check size={14} /> Envoyé
                  </span>
                ) : (
                  'Prendre contact'
                )}
              </button>
            </form>
            {emailSubmitted && (
              <p className="text-xs text-[#F6D91A]">
                Merci ! Vous pouvez aussi écrire directement via les coordonnées ci-dessous.
              </p>
            )}
          </div>
          <div className="md:col-span-5 flex justify-center md:justify-end">
            <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-t-3xl overflow-hidden bg-[#1F211E] border border-white/10">
              {ctaImg ? (
                <img
                  src={ctaImg}
                  alt={fullName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#2C2F2A] to-[#121311] text-[#F6D91A]">
                  <YellowAsterisk className="w-12 h-12 mb-2" />
                  <span className="text-xs text-white/75 font-semibold">{fullName}</span>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Curved Bright Yellow Footer */}
      <footer className="bg-[#F6D91A] text-[#0D0E0D] rounded-t-[40px] sm:rounded-t-[60px] pt-12 pb-10">
        <div className="max-w-5xl mx-auto px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#0D0E0D]/15 pb-8">
            <div className="text-2xl font-extrabold tracking-tight">
              {fullName}
            </div>
            <p className="text-xs sm:text-sm max-w-sm text-[#0D0E0D]/80 leading-relaxed">
              {data.quoteText}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs">
            <div className="space-y-2">
              <div className="font-extrabold text-sm">Services</div>
              <ul className="space-y-1.5 text-[#0D0E0D]/80">
                {services.map((s) => (
                  <li key={s.id}>{s.title}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <div className="font-extrabold text-sm">Navigation</div>
              <ul className="space-y-1.5 text-[#0D0E0D]/80">
                <li>
                  <button type="button" onClick={() => scrollToSection('ay-hero')} className="hover:underline cursor-pointer">
                    Accueil
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection('ay-impact')} className="hover:underline cursor-pointer">
                    À propos
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection('ay-services')} className="hover:underline cursor-pointer">
                    Services
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection('ay-projects')} className="hover:underline cursor-pointer">
                    Projets
                  </button>
                </li>
              </ul>
            </div>
            <div className="space-y-2">
              <div className="font-extrabold text-sm">Contact</div>
              <ul className="space-y-1.5 text-[#0D0E0D]/80">
                {showContact && doc.personal.email && (
                  <li className="flex items-center gap-1.5 break-all">
                    <Mail size={12} className="shrink-0" />
                    <a href={`mailto:${doc.personal.email}`} className="hover:underline">
                      {doc.personal.email}
                    </a>
                  </li>
                )}
                {showContact && doc.personal.phone && (
                  <li className="flex items-center gap-1.5">
                    <Phone size={12} className="shrink-0" />
                    <span>{doc.personal.phone}</span>
                  </li>
                )}
                {linkedinUrl && (
                  <li>
                    <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="hover:underline font-semibold">
                      LinkedIn ↗
                    </a>
                  </li>
                )}
                {websiteUrl && (
                  <li>
                    <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="hover:underline font-semibold">
                      Site web ↗
                    </a>
                  </li>
                )}
              </ul>
            </div>
            <div className="space-y-2">
              <div className="font-extrabold text-sm">Localisation</div>
              <p className="text-[#0D0E0D]/80 flex items-start gap-1.5">
                <MapPin size={13} className="shrink-0 mt-0.5" />
                <span>{doc.personal.location || 'Disponible en télétravail'}</span>
              </p>
            </div>
          </div>
        </div>
      </footer>

      <PortfolioLightbox
        item={lightboxItem}
        onClose={() => setLightboxItem(null)}
        isDark
        accentColor="#F6D91A"
        contactEmail={doc.personal.email}
        showContact={showContact}
      />
    </div>
  );
}
