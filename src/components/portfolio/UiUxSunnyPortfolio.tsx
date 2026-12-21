import React, { useMemo, useState } from 'react';
import {
  Code2,
  Download,
  Globe,
  Layers,
  Layout,
  Lightbulb,
  Linkedin,
  Mail,
  Palette,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { CVDocument, PortfolioData, PortfolioServiceItem } from '../../types/wemantche';
import {
  getInitials,
  getProjectImageUrl,
  getSlotImageUrl,
  safeExternalUrl,
} from '../../utils/portfolioHelpers';
import { LightboxProjectItem, PortfolioLightbox } from './PortfolioLightbox';

interface Props {
  doc: CVDocument;
  data: PortfolioData;
  showContact: boolean;
}

function ServiceDuoIcon({ icon }: { icon: PortfolioServiceItem['icon'] }) {
  const map: Record<PortfolioServiceItem['icon'], React.ReactNode> = {
    layout: <Layout size={26} className="text-[#1D8BF1]" />,
    code: <Code2 size={26} className="text-[#1D8BF1]" />,
    palette: <Palette size={26} className="text-[#1D8BF1]" />,
    smartphone: <Smartphone size={26} className="text-[#1D8BF1]" />,
    layers: <Layers size={26} className="text-[#1D8BF1]" />,
    sparkles: <Lightbulb size={26} className="text-[#1D8BF1]" />,
  };
  return (
    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FACC15]/25 border border-[#FACC15]/60 flex items-center justify-center relative">
      {map[icon] || <Sparkles size={26} className="text-[#1D8BF1]" />}
      <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#FACC15] border-2 border-[#F1F5F9]" />
    </div>
  );
}

function BrushPortraitFrame({
  imageUrl,
  alt,
  initials,
  variant = 'hero',
}: {
  imageUrl: string | null;
  alt: string;
  initials: string;
  variant?: 'hero' | 'about';
}) {
  return (
    <div className="relative w-64 h-64 sm:w-80 sm:h-80 mx-auto flex items-center justify-center">
      {/* Vivid Blue Painted Brush Layers */}
      <svg
        viewBox="0 0 320 320"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d={
            variant === 'hero'
              ? 'M42 58 L272 34 L286 64 L32 82 Z M28 96 L288 78 L296 128 L22 142 Z M36 146 L292 134 L282 198 L30 208 Z M26 212 L292 204 L276 266 L38 278 Z M46 270 L264 260 L252 288 L56 294 Z'
              : 'M32 66 L268 42 L280 92 L24 108 Z M26 112 L286 98 L294 158 L22 168 Z M34 174 L288 164 L276 226 L26 238 Z M38 242 L272 232 L258 282 L48 288 Z'
          }
          fill="#1D8BF1"
          opacity="0.92"
        />
        <path
          d="M52 24 L256 18 L248 38 L44 44 Z M22 260 L278 250 L268 272 L18 280 Z"
          fill="#38BDF8"
          opacity="0.5"
        />
      </svg>

      <div className="relative z-10 w-52 h-56 sm:w-60 sm:h-64 rounded-2xl overflow-hidden bg-white/15 backdrop-blur-[1px] flex items-end justify-center shadow-lg border-2 border-white/60">
        {imageUrl ? (
          <img src={imageUrl} alt={alt} className="w-full h-full object-cover object-top" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0EA5E9] to-[#1D4ED8] flex flex-col items-center justify-center text-white">
            <span className="text-6xl font-extrabold">{initials}</span>
            <span className="text-xs text-white/85 font-semibold mt-1">{alt}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function UiUxSunnyPortfolio({ doc, data, showContact }: Props) {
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

  return (
    <div
      className="min-h-screen bg-white text-[#0F172A] overflow-x-clip"
      style={{ fontFamily: "'Plus Jakarta Sans', 'DM Sans', sans-serif" }}
    >
      {/* Top Bar */}
      <header className="max-w-5xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="inline-flex items-center -space-x-2" aria-hidden="true">
            <span className="w-6 h-6 rounded-full bg-[#FACC15]" />
            <span className="w-6 h-6 rounded-full bg-[#1D8BF1]" />
          </span>
          <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#0F172A] whitespace-nowrap">
            {fullName}
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-[#334155]">
          <button
            type="button"
            onClick={() => scrollTo('ux-hero')}
            className="hover:text-[#1D8BF1] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Accueil
          </button>
          <button
            type="button"
            onClick={() => scrollTo('ux-about')}
            className="hover:text-[#1D8BF1] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            À propos
          </button>
          <button
            type="button"
            onClick={() => scrollTo('ux-services')}
            className="hover:text-[#1D8BF1] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Services
          </button>
          <button
            type="button"
            onClick={() => scrollTo('ux-projects')}
            className="hover:text-[#1D8BF1] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Projets
          </button>
        </nav>

        <button
          type="button"
          onClick={() =>
            showContact && doc.personal.email
              ? (window.location.href = `mailto:${doc.personal.email}`)
              : scrollTo('ux-about')
          }
          className="h-9 px-5 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#0F172A] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          Contactez-moi
        </button>
      </header>

      {/* Asymmetric Hero */}
      <section
        id="ux-hero"
        className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center"
      >
        <div className="md:col-span-6 space-y-4 text-center md:text-left">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#334155]">Bonjour, je suis</p>
            <p className="text-base font-extrabold text-[#1D8BF1]">{fullName}</p>
            <h1 className="text-4xl sm:text-5xl font-extrabold leading-[1.08] tracking-tight text-[#EAB308]">
              {doc.personal.title || data.headline}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed max-w-md mx-auto md:mx-0">
            {data.subheadline}
          </p>
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                showContact && doc.personal.email
                  ? (window.location.href = `mailto:${doc.personal.email}`)
                  : scrollTo('ux-projects')
              }
              className="h-10 px-6 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#0F172A] text-xs font-extrabold cursor-pointer transition-colors"
            >
              {data.ctaPrimaryLabel || 'Me recruter'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-5 rounded-full border border-[#CBD5E1] hover:border-[#1D8BF1] text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download size={13} />
              <span>{data.ctaSecondaryLabel || 'Télécharger CV'}</span>
            </button>
          </div>
        </div>

        <div className="md:col-span-6">
          <BrushPortraitFrame
            imageUrl={heroImg}
            alt={fullName}
            initials={initials}
            variant="hero"
          />
        </div>
      </section>

      {/* Centered Social Icon Row */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-12 flex items-center justify-center gap-6 text-[#1D8BF1]">
        {linkedinUrl && (
          <a
            href={linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
            className="w-9 h-9 rounded-full bg-[#EFF6FF] hover:bg-[#1D8BF1] hover:text-white flex items-center justify-center transition-colors"
          >
            <Linkedin size={16} />
          </a>
        )}
        {websiteUrl && (
          <a
            href={websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Site web"
            className="w-9 h-9 rounded-full bg-[#EFF6FF] hover:bg-[#1D8BF1] hover:text-white flex items-center justify-center transition-colors"
          >
            <Globe size={16} />
          </a>
        )}
        {githubUrl && (
          <a
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="w-9 h-9 rounded-full bg-[#EFF6FF] hover:bg-[#1D8BF1] hover:text-white flex items-center justify-center text-xs font-extrabold transition-colors"
          >
            GH
          </a>
        )}
        {showContact && doc.personal.email && (
          <a
            href={`mailto:${doc.personal.email}`}
            aria-label="E-mail"
            className="w-9 h-9 rounded-full bg-[#EFF6FF] hover:bg-[#1D8BF1] hover:text-white flex items-center justify-center transition-colors"
          >
            <Mail size={16} />
          </a>
        )}
      </div>

      {/* About Me Split with Yellow Slider Skill Bars */}
      <section
        id="ux-about"
        className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 md:grid-cols-12 gap-10 items-center"
      >
        <div className="md:col-span-5">
          <BrushPortraitFrame
            imageUrl={aboutImg}
            alt={fullName}
            initials={initials}
            variant="about"
          />
        </div>

        <div className="md:col-span-7 space-y-5">
          <h2 className="text-3xl font-extrabold text-[#0F172A]">À propos de moi</h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            {doc.personal.summary || data.subheadline}
          </p>

          <div className="space-y-4 pt-2">
            {(skills.length > 0
              ? skills
              : [
                  { id: 's1', name: 'UI / UX Design', level: 5 },
                  { id: 's2', name: 'Design Web', level: 4 },
                  { id: 's3', name: 'Design Mobile', level: 4 },
                  { id: 's4', name: 'Identité Visuelle', level: 4 },
                ]
            ).map((sk) => {
              const pct = Math.min(100, Math.max(20, Math.round((sk.level / 5) * 96)));
              return (
                <div key={sk.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#0F172A]">
                    <span>{sk.name}</span>
                    <span className="font-mono tabular-nums">{pct}%</span>
                  </div>
                  <div className="relative h-2 rounded-full bg-[#E2E8F0]">
                    <div
                      className="h-full rounded-full bg-[#FACC15]"
                      style={{ width: `${pct}%` }}
                    />
                    <span
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-[#FACC15] shadow-xs"
                      style={{ left: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Services 3x2 Soft Gray Card Grid */}
      <section
        id="ux-services"
        className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8 text-center"
      >
        <div className="space-y-2 max-w-lg mx-auto">
          <h2 className="text-3xl font-extrabold text-[#0F172A]">Services</h2>
          <p className="text-xs sm:text-sm text-[#64748B]">
            Des compétences complémentaires pour concevoir des produits utiles, esthétiques et performants.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((srv) => (
            <div
              key={srv.id}
              className="rounded-2xl bg-[#F1F5F9] hover:bg-[#E8F2FC] border border-transparent hover:border-[#1D8BF1]/30 p-7 space-y-3 transition-colors"
            >
              <ServiceDuoIcon icon={srv.icon} />
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#0F172A] pt-1">
                {srv.title}
              </h3>
              <p className="text-xs text-[#64748B] leading-relaxed line-clamp-3">
                {srv.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Filterable Projects Gallery */}
      <section
        id="ux-projects"
        className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-7 text-center"
      >
        <div className="space-y-2 max-w-lg mx-auto">
          <h2 className="text-3xl font-extrabold text-[#0F172A]">Mes Projets</h2>
          <p className="text-xs sm:text-sm text-[#64748B]">
            Parcourez une sélection de réalisations filtrées par discipline.
          </p>
        </div>

        {categories.length > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {categories.map((cat) => {
              const active = cat === selectedCategory;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-8 px-4 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FACC15] text-[#0F172A] shadow-2xs'
                      : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {filteredProjects.length === 0 ? (
          <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-8 text-xs text-[#64748B]">
            Aucun projet dans cette catégorie pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-left">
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
                  className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#1D8BF1] overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-gradient-to-br from-[#EFF6FF] to-[#FEF9C3] overflow-hidden flex items-center justify-center">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={proj.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="text-center p-4 space-y-1">
                        <span className="w-10 h-10 rounded-xl bg-white text-[#1D8BF1] flex items-center justify-center mx-auto shadow-2xs">
                          <Layout size={20} />
                        </span>
                        <span className="block text-[11px] font-bold text-[#1D8BF1]">
                          {meta?.category || 'Projet'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-1 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#1D8BF1]">
                      {meta?.category || 'Projet'}
                    </div>
                    <h3 className="text-sm font-extrabold text-[#0F172A] line-clamp-1">
                      {proj.title}
                    </h3>
                    <p className="text-xs text-[#64748B] line-clamp-2">{proj.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Footer */}
      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-8 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="flex items-center gap-2 font-extrabold text-[#0F172A]">
            <span className="inline-flex items-center -space-x-1.5" aria-hidden="true">
              <span className="w-4 h-4 rounded-full bg-[#FACC15]" />
              <span className="w-4 h-4 rounded-full bg-[#1D8BF1]" />
            </span>
            <span>{fullName}</span>
          </div>
          {showContact && doc.personal.email && (
            <a
              href={`mailto:${doc.personal.email}`}
              className="font-semibold text-[#1D8BF1] hover:underline"
            >
              {doc.personal.email}
            </a>
          )}
        </div>
      </footer>

      <PortfolioLightbox
        item={lightboxItem}
        onClose={() => setLightboxItem(null)}
        isDark={false}
        accentColor="#1D8BF1"
        contactEmail={doc.personal.email}
        showContact={showContact}
      />
    </div>
  );
}
