import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Download,
  Globe,
  Linkedin,
  Mail,
  Sparkles,
  Star,
} from 'lucide-react';
import { CVDocument, PortfolioData } from '../../types/wemantche';
import {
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

export function DesignerAmberPortfolio({ doc, data, showContact }: Props) {
  const [openServiceIdx, setOpenServiceIdx] = useState(1 < data.services.length ? 1 : 0);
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
  const floatingPills =
    skills.length > 0
      ? skills.slice(0, 6)
      : ['UI/UX Design', 'Prototype', 'Design System', 'Application', 'Web Design'];

  const services = data.services.slice(0, 5);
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

  const socialItems = useMemo(
    () =>
      [
        linkedinUrl ? { label: 'LinkedIn', href: linkedinUrl, icon: <Linkedin size={13} /> } : null,
        websiteUrl ? { label: 'Site web', href: websiteUrl, icon: <Globe size={13} /> } : null,
        githubUrl ? { label: 'GitHub', href: githubUrl, icon: <span className="text-[10px] font-bold">GH</span> } : null,
        behanceUrl ? { label: 'Behance', href: behanceUrl, icon: <span className="text-[10px] font-bold">Bē</span> } : null,
      ].filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [linkedinUrl, websiteUrl, githubUrl, behanceUrl]
  );

  return (
    <div
      className="min-h-screen bg-[#FBF8F1] text-[#16120E] overflow-x-clip"
      style={{ fontFamily: "'DM Sans', 'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Floating Black Navbar */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
        <nav
          aria-label="Navigation principale"
          className="bg-[#16120E] text-white rounded-full px-3 sm:px-5 h-13 flex items-center justify-between gap-3 shadow-lg"
        >
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-full bg-[#F59E0B] text-[#16120E] font-extrabold text-xs flex items-center justify-center">
              {initials.slice(0, 1)}
            </span>
            <span className="text-sm font-bold tracking-tight whitespace-nowrap">
              {firstName}
              <span className="text-[#F59E0B]">.</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-5 text-xs font-medium text-slate-300">
            <button
              type="button"
              onClick={() => scrollTo('da-hero')}
              className="text-[#F59E0B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Accueil
            </button>
            <button
              type="button"
              onClick={() => scrollTo('da-services')}
              className="hover:text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Services
            </button>
            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => scrollTo('da-projects')}
                className="hover:text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Projets
              </button>
            )}
            <button
              type="button"
              onClick={() => scrollTo('da-about')}
              className="hover:text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              À propos
            </button>
          </div>

          <button
            type="button"
            onClick={() => scrollTo('da-about')}
            className="h-8 px-4 rounded-full bg-white text-[#16120E] text-xs font-bold hover:bg-[#F59E0B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Discutons
          </button>
        </nav>
      </div>

      {/* Hero Section */}
      <section id="da-hero" className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-0 relative">
        {/* Intro Pill */}
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-[#E7E0D3] text-xs font-medium text-[#3F372E] shadow-2xs">
            <Sparkles size={13} className="text-[#F59E0B]" />
            <span>{data.badgeLabel || doc.personal.title || 'Designer indépendant'}</span>
          </span>
        </div>

        {/* Big Name Heading + Circular Rotating Seal */}
        <div className="relative text-center mt-5 mb-2">
          <h1
            className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Je suis{' '}
            <span className="text-[#F59E0B]">
              {firstName} {lastName}
            </span>
          </h1>
          <p className="text-sm text-[#5C5348] mt-2">
            {doc.personal.title || 'Product Designer'}
            {doc.personal.location ? ` · ${doc.personal.location}` : ''}
          </p>

          {/* Circular Seal Badge */}
          <div className="hidden sm:flex absolute right-0 top-0 w-24 h-24 items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-[#16120E] text-white flex flex-col items-center justify-center shadow-lg border-4 border-[#FBF8F1] relative">
              <span className="text-[8px] font-bold tracking-[0.2em] uppercase text-[#F59E0B]">
                DISPO
              </span>
              <ArrowRight size={18} className="text-[#F59E0B] my-0.5" />
              <span className="text-[8px] font-bold tracking-[0.15em] uppercase text-white/90">
                PROJET
              </span>
            </div>
          </div>
        </div>

        {/* 3-Column Stage: Social+Reviews | Center Portrait | Quote+Pills */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end pt-6">
          <div className="md:col-span-3 pb-8 md:pb-16 space-y-6 text-center md:text-left order-2 md:order-1">
            {socialItems.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-[#6B6257]">Me retrouver sur</div>
                <div className="flex items-center justify-center md:justify-start gap-2">
                  {socialItems.map((s) => (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      className="w-8 h-8 rounded-full bg-[#16120E] text-white hover:bg-[#F59E0B] hover:text-[#16120E] flex items-center justify-center transition-colors"
                    >
                      {s.icon}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-center md:justify-start gap-0.5 text-[#F59E0B]">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} size={13} fill="currentColor" />
                ))}
              </div>
              <div className="text-xs font-bold text-[#16120E] font-mono tabular-nums">
                {data.stats[0]?.value || '5+'}{' '}
                <span className="font-normal text-[#5C5348]">
                  {data.stats[0]?.label || 'ans d’expérience'}
                </span>
              </div>
              <div className="text-[11px] text-[#6B6257]">
                {data.stats[1]?.value || '10+'} {data.stats[1]?.label || 'projets livrés'}
              </div>
            </div>
          </div>

          <div className="md:col-span-6 relative flex justify-center order-1 md:order-2">
            {/* Soft Concentric Halo */}
            <div className="w-72 h-72 sm:w-88 sm:h-88 rounded-full bg-[#EFE9DC]/80 flex items-end justify-center overflow-hidden relative">
              {heroImg ? (
                <img
                  src={heroImg}
                  alt={fullName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#EDE6D6] to-[#DFD5C0] text-[#16120E]">
                  <span className="text-7xl font-extrabold tracking-tight">{initials}</span>
                  <span className="text-xs font-semibold text-[#5C5348] mt-2">{fullName}</span>
                </div>
              )}
            </div>

            {/* Overlapping Dual Buttons */}
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center bg-white p-1 rounded-full border border-[#16120E] shadow-xl whitespace-nowrap">
              <button
                type="button"
                onClick={() => scrollTo(projects.length > 0 ? 'da-projects' : 'da-services')}
                className="h-9 px-5 rounded-full bg-[#F59E0B] text-[#16120E] text-xs font-extrabold inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer transition-all"
              >
                <span>{data.ctaPrimaryLabel || 'Portfolio'}</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => scrollTo('da-about')}
                className="h-9 px-5 rounded-full bg-white text-[#16120E] text-xs font-bold hover:bg-[#F5EFE2] cursor-pointer transition-colors"
              >
                Me recruter
              </button>
            </div>
          </div>

          <div className="md:col-span-3 pb-8 md:pb-16 space-y-5 text-center md:text-right order-3">
            <div className="space-y-1">
              <div className="text-3xl font-serif text-[#F59E0B] leading-none">“</div>
              <p className="text-xs text-[#3F372E] font-medium leading-relaxed">
                {data.quoteText}
              </p>
            </div>
            <div className="flex flex-wrap justify-center md:justify-end gap-1.5">
              {floatingPills.slice(0, 5).map((pill, i) => (
                <span
                  key={`${pill}-${i}`}
                  className={`text-[11px] font-bold px-3 py-1 rounded-full ${
                    i % 2 === 0
                      ? 'bg-[#16120E] text-white'
                      : 'bg-[#F59E0B] text-[#16120E]'
                  }`}
                >
                  {pill}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Black & Amber Marquee Strip */}
      <div className="bg-[#16120E] text-white border-y-4 border-[#F59E0B] py-3.5 px-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
          {marqueeWords.map((word, idx) => (
            <React.Fragment key={`${word}-${idx}`}>
              <span className="text-sm sm:text-base font-bold tracking-wide">{word}</span>
              {idx < marqueeWords.length - 1 && (
                <Sparkles size={14} className="text-[#F59E0B] shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Interactive Numbered Services Accordion */}
      <section id="da-services" className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#3F372E]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
              <span>Mes Services</span>
            </div>
            <h2
              className="text-3xl sm:text-4xl font-extrabold tracking-tight"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Comment je donne{' '}
              <span className="text-[#F59E0B]">vie aux idées</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={() => scrollTo('da-projects')}
            className="h-10 pl-4 pr-1.5 rounded-full border border-[#16120E] bg-[#F59E0B] text-[#16120E] text-xs font-extrabold inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer hover:brightness-95 transition-all"
          >
            <span>Voir mes projets</span>
            <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center">
              <ArrowRight size={13} />
            </span>
          </button>
        </div>

        <div className="space-y-3">
          {services.map((srv, idx) => {
            const isOpen = idx === openServiceIdx;
            return (
              <div
                key={srv.id}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isOpen
                    ? 'bg-[#16120E] text-white border-[#16120E] shadow-xl'
                    : 'bg-white text-[#16120E] border-[#E8E1D3] hover:border-[#F59E0B]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenServiceIdx(idx)}
                  className="w-full px-5 sm:px-7 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-4 sm:gap-8 min-w-0">
                    <span
                      className={`text-xs font-bold font-mono tabular-nums px-2.5 py-1 rounded-full shrink-0 ${
                        isOpen
                          ? 'bg-white/10 text-[#F59E0B]'
                          : 'bg-[#FBF8F1] text-[#D97706]'
                      }`}
                    >
                      0{idx + 1}.
                    </span>
                    <span className="text-base sm:text-xl font-extrabold truncate">
                      {srv.title}
                    </span>
                  </div>
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform ${
                      isOpen
                        ? 'bg-[#F59E0B] text-[#16120E]'
                        : 'bg-[#F59E0B] text-[#16120E]'
                    }`}
                  >
                    <ArrowUpRight size={16} />
                  </span>
                </button>

                {isOpen && (
                  <div className="px-5 sm:px-7 pb-6 sm:pl-[88px] space-y-4">
                    {srv.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {srv.tags.map((tag, ti) => (
                          <span
                            key={`${tag}-${ti}`}
                            className="text-xs font-medium px-3 py-1 rounded-full border border-white/20 text-slate-200"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
                      {srv.description}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Selected Projects Grid */}
      {projects.length > 0 && (
        <section
          id="da-projects"
          className="max-w-5xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20 space-y-6"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#3F372E]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
              <span>Réalisations sélectionnées</span>
            </div>
            <h2
              className="text-2xl sm:text-3xl font-extrabold"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Projets <span className="text-[#F59E0B]">récents</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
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
                  className="text-left rounded-2xl bg-white border border-[#E8E1D3] hover:border-[#F59E0B] overflow-hidden shadow-xs transition-all cursor-pointer group flex flex-col"
                >
                  <div className="aspect-[16/10] w-full bg-[#F2ECE0] overflow-hidden flex items-center justify-center">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={proj.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <span className="text-2xl font-extrabold text-[#D97706]/50">
                        0{idx + 1}
                      </span>
                    )}
                  </div>
                  <div className="p-4 space-y-1.5 flex-1">
                    <div className="text-[11px] font-bold text-[#D97706]">
                      {meta?.category || 'Projet'}
                    </div>
                    <h3 className="text-sm font-extrabold text-[#16120E] line-clamp-1">
                      {proj.title}
                    </h3>
                    <p className="text-xs text-[#5C5348] line-clamp-2">{proj.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Dark Bottom About Section with Amber-Backed Portrait & Signature */}
      <section
        id="da-about"
        className="bg-[#16120E] text-white border-t-4 border-[#F59E0B] py-16 sm:py-20"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-5 relative flex justify-center">
            <div className="relative w-64 h-72 sm:w-72 sm:h-80 rounded-[32px] bg-[#F59E0B] overflow-hidden flex items-end justify-center shadow-2xl">
              {aboutImg ? (
                <img
                  src={aboutImg}
                  alt={fullName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <span className="text-7xl font-extrabold text-[#16120E]/85 self-center">
                  {initials}
                </span>
              )}
            </div>

            {/* Floating Skill Pills Overlapping Portrait */}
            <div className="absolute -bottom-3 inset-x-2 flex flex-wrap justify-center gap-1.5">
              {floatingPills.slice(0, 4).map((pill, i) => (
                <span
                  key={`ab-${pill}-${i}`}
                  className={`text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md ${
                    i % 2 === 0
                      ? 'bg-[#16120E] text-white border border-white/15 -rotate-2'
                      : 'bg-[#F59E0B] text-[#16120E] rotate-2'
                  }`}
                >
                  {pill}
                </span>
              ))}
            </div>
          </div>

          <div className="md:col-span-7 space-y-5 pt-4 md:pt-0">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
              <span>À propos</span>
            </div>
            <h2
              className="text-3xl sm:text-4xl font-extrabold leading-tight"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Qui est <span className="text-[#F59E0B]">{fullName}</span> ?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              {doc.personal.summary || data.subheadline}
            </p>

            {showContact && (doc.personal.email || doc.personal.phone) && (
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300">
                {doc.personal.email && (
                  <a
                    href={`mailto:${doc.personal.email}`}
                    className="inline-flex items-center gap-1.5 hover:text-[#F59E0B]"
                  >
                    <Mail size={13} className="text-[#F59E0B]" />
                    <span>{doc.personal.email}</span>
                  </a>
                )}
                {doc.personal.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <span>{doc.personal.phone}</span>
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 pl-4 pr-1.5 rounded-full bg-[#F59E0B] text-[#16120E] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer hover:brightness-95 transition-all"
              >
                <Download size={13} />
                <span>Télécharger CV</span>
                <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center">
                  <ArrowRight size={13} />
                </span>
              </button>
              <span
                className="text-3xl sm:text-4xl text-white/95"
                style={{ fontFamily: "'Dancing Script', cursive" }}
              >
                {data.signatureName || fullName}
              </span>
            </div>
          </div>
        </div>
      </section>

      <PortfolioLightbox
        item={lightboxItem}
        onClose={() => setLightboxItem(null)}
        isDark={false}
        accentColor="#F59E0B"
        contactEmail={doc.personal.email}
        showContact={showContact}
      />
    </div>
  );
}
