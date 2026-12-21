import React, { useState } from 'react';
import {
  ArrowUpRight,
  Code2,
  Github,
  Linkedin,
  Mail,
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

const STACK_COLORS = [
  'bg-amber-100 text-amber-800 border-amber-200',
  'bg-sky-100 text-sky-800 border-sky-200',
  'bg-emerald-100 text-emerald-800 border-emerald-200',
  'bg-indigo-100 text-indigo-800 border-indigo-200',
  'bg-slate-100 text-slate-800 border-slate-200',
  'bg-cyan-100 text-cyan-800 border-cyan-200',
  'bg-orange-100 text-orange-800 border-orange-200',
];

export function DevMinimalPortfolio({ doc, data, showContact }: Props) {
  const [lightboxItem, setLightboxItem] = useState<LightboxProjectItem | null>(null);

  const fullName = doc.personal.fullName || 'Développeur';
  const { first: firstName } = splitFullName(fullName);
  const initials = getInitials(fullName);

  const heroImg = getSlotImageUrl(data, doc, 'hero', { allowCvPhotoFallback: true });
  const aboutImg = getSlotImageUrl(data, doc, 'about', { allowCvPhotoFallback: true });

  const skills = (doc.skills || []).slice(0, 10);
  const projects = doc.projects || [];
  const experiences = (doc.experiences || []).slice(0, 4);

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

  return (
    <div
      className="min-h-screen bg-[#ECEBE6] py-0 sm:py-8 px-0 sm:px-6 text-[#111827]"
      style={{ fontFamily: "'DM Sans', 'Plus Jakarta Sans', sans-serif" }}
    >
      <div className="max-w-4xl mx-auto bg-[#FAF9F6] sm:rounded-2xl border-y sm:border border-[#DFDDD6] shadow-lg overflow-hidden">
        {/* 3-Zone Crisp Top Bar */}
        <header className="px-5 sm:px-10 h-14 border-b border-[#E7E5DE] flex items-center justify-between gap-4">
          <div className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.08em] text-[#111827] whitespace-nowrap shrink-0">
            {fullName}
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#52525B]">
            <button
              type="button"
              onClick={() => scrollTo('dm-hero')}
              className="hover:text-[#111827] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Accueil
            </button>
            <button
              type="button"
              onClick={() => scrollTo('dm-projects')}
              className="hover:text-[#111827] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Projets
            </button>
            <button
              type="button"
              onClick={() => scrollTo('dm-about')}
              className="hover:text-[#111827] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              À propos
            </button>
            <button
              type="button"
              onClick={() => scrollTo('dm-contact')}
              className="hover:text-[#111827] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {githubUrl ? (
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] hover:opacity-70 transition-opacity whitespace-nowrap"
              >
                <Github size={15} />
                <span className="hidden sm:inline">GitHub</span>
              </a>
            ) : linkedinUrl ? (
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] hover:opacity-70 transition-opacity whitespace-nowrap"
              >
                <Linkedin size={15} />
                <span className="hidden sm:inline">LinkedIn</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-mono text-[#64748B]">
                <Code2 size={14} />
                <span>dev</span>
              </span>
            )}
          </div>
        </header>

        <div className="px-5 sm:px-10 py-10 sm:py-12 space-y-12">
          {/* Left-Aligned Hero + Circular Avatar Right */}
          <section
            id="dm-hero"
            className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center"
          >
            <div className="md:col-span-8 space-y-5 order-2 md:order-1">
              <h1
                className="text-3xl sm:text-[42px] font-extrabold tracking-tight leading-[1.1] text-[#111827]"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                {data.headline || `Bonjour, je suis ${firstName}.`}
              </h1>
              <p className="text-sm sm:text-[15px] text-[#52525B] leading-relaxed max-w-lg">
                {data.subheadline}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => scrollTo('dm-projects')}
                  className="h-10 px-5 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  {data.ctaPrimaryLabel || 'Voir les projets'}
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo('dm-contact')}
                  className="h-10 px-5 rounded-lg bg-white hover:bg-[#F3F2EE] border border-[#D6D3CB] text-[#111827] text-xs font-semibold cursor-pointer transition-colors"
                >
                  {data.ctaSecondaryLabel || 'Me contacter'}
                </button>
              </div>
            </div>

            <div className="md:col-span-4 flex flex-col items-center md:items-end gap-3 order-1 md:order-2">
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full overflow-hidden border border-[#DFDDD6] bg-[#EAE8E1] flex items-center justify-center shrink-0">
                {heroImg ? (
                  <img
                    src={heroImg}
                    alt={fullName}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="text-4xl font-extrabold text-[#111827]/75">{initials}</span>
                )}
              </div>
              {data.availabilityText && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFECE4] border border-[#DFDDD6] text-[11px] font-medium text-[#3F3F46]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>{data.availabilityText}</span>
                </div>
              )}
            </div>
          </section>

          {/* Horizontal Tech Stack Chip Strip */}
          {skills.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
                Stack technique
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {skills.map((skill, idx) => (
                  <span
                    key={skill.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E5E3DD] text-xs font-semibold text-[#111827]"
                  >
                    <span
                      className={`w-4 h-4 rounded text-[9px] font-extrabold font-mono flex items-center justify-center border ${
                        STACK_COLORS[idx % STACK_COLORS.length]
                      }`}
                    >
                      {skill.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span>{skill.name}</span>
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Featured Projects 3-Column Grid */}
          <section id="dm-projects" className="space-y-4">
            <h2 className="text-base font-extrabold text-[#111827]">Projets phares</h2>
            {projects.length === 0 ? (
              <div className="rounded-xl bg-white border border-[#E5E3DD] p-6 text-xs text-[#64748B]">
                Ajoutez vos projets dans le Studio CV ou dans l’éditeur Portfolio pour les afficher ici.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.map((proj, idx) => {
                  const imgUrl = getProjectImageUrl(data, proj.id, idx);
                  const meta = data.projectMeta?.[proj.id];
                  const techLine =
                    meta?.tags && meta.tags.length > 0
                      ? meta.tags.join(' · ')
                      : meta?.category || proj.role || 'Projet';
                  return (
                    <article
                      key={proj.id}
                      className="rounded-xl bg-white border border-[#E5E3DD] overflow-hidden flex flex-col hover:border-[#111827]/40 transition-colors"
                    >
                      <div className="aspect-[16/10] bg-[#ECEAE4] border-b border-[#E5E3DD] overflow-hidden flex items-center justify-center p-0">
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={proj.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full p-4 flex flex-col justify-between bg-gradient-to-br from-[#F3F2EE] to-[#E5E3DC] font-mono text-[10px] text-[#52525B]">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-red-300" />
                              <span className="w-2 h-2 rounded-full bg-amber-300" />
                              <span className="w-2 h-2 rounded-full bg-emerald-300" />
                            </div>
                            <div className="rounded bg-[#111827] text-emerald-300 p-2.5 space-y-1">
                              <div className="truncate">$ project --open</div>
                              <div className="text-white/80 truncate">{proj.title}</div>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="p-4 flex flex-col gap-2 flex-1">
                        <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#111827] line-clamp-1">
                          {proj.title}
                        </h3>
                        <p className="text-[11px] font-mono text-[#52525B] line-clamp-1 bg-[#F5F4F0] px-2 py-1 rounded">
                          {techLine}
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
                          className="mt-auto pt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#111827] hover:underline cursor-pointer w-fit"
                        >
                          <span>Voir le projet</span>
                          <ArrowUpRight size={13} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3-Column Footer Grid: About | Experience Timeline | Contact */}
          <section
            id="dm-about"
            className="pt-8 border-t border-[#E5E3DD] grid grid-cols-1 md:grid-cols-12 gap-8"
          >
            {/* About */}
            <div className="md:col-span-4 space-y-3">
              <h2 className="text-sm font-extrabold text-[#111827]">À propos</h2>
              <div className="flex items-start gap-3">
                <p className="text-xs text-[#52525B] leading-relaxed flex-1">
                  {doc.personal.summary || data.subheadline}
                </p>
                <div className="w-11 h-11 rounded-full overflow-hidden border border-[#DFDDD6] bg-[#EAE8E1] shrink-0 flex items-center justify-center">
                  {aboutImg ? (
                    <img
                      src={aboutImg}
                      alt={fullName}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="text-xs font-bold text-[#111827]">{initials}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Experience Vertical Dot Timeline */}
            <div className="md:col-span-4 space-y-3">
              <h2 className="text-sm font-extrabold text-[#111827]">Expérience</h2>
              <div className="relative pl-5 space-y-4">
                <div className="absolute left-[5px] top-1.5 bottom-1.5 w-px bg-[#D6D3CB]" />
                {experiences.map((exp) => (
                  <div key={exp.id} className="relative">
                    <span className="absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full bg-[#9CA3AF] border-2 border-[#FAF9F6]" />
                    <div className="text-xs font-bold text-[#111827] leading-snug">
                      {exp.role}
                    </div>
                    <div className="text-[11px] text-[#64748B] leading-snug">
                      {exp.company} · <span className="font-mono tabular-nums">{exp.period}</span>
                    </div>
                  </div>
                ))}
                {experiences.length === 0 && (
                  <p className="text-xs text-[#64748B]">Aucune expérience renseignée.</p>
                )}
              </div>
            </div>

            {/* Contact */}
            <div id="dm-contact" className="md:col-span-4 space-y-3">
              <h2 className="text-sm font-extrabold text-[#111827]">Contact</h2>
              <p className="text-xl font-extrabold leading-tight text-[#111827]">
                Construisons quelque chose d’utile.
              </p>
              {showContact && doc.personal.email ? (
                <a
                  href={`mailto:${doc.personal.email}`}
                  className="w-full h-10 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Mail size={14} />
                  <span>Me contacter</span>
                </a>
              ) : (
                <div className="text-xs text-[#64748B]">
                  Coordonnées masquées par le propriétaire.
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-[#111827]">
                {githubUrl && (
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:underline"
                  >
                    <Github size={14} />
                    <span>GitHub</span>
                  </a>
                )}
                {linkedinUrl && (
                  <a
                    href={linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:underline"
                  >
                    <Linkedin size={14} />
                    <span>LinkedIn</span>
                  </a>
                )}
                {websiteUrl && !githubUrl && (
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:underline"
                  >
                    <span>Site web ↗</span>
                  </a>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      <PortfolioLightbox
        item={lightboxItem}
        onClose={() => setLightboxItem(null)}
        isDark={false}
        accentColor="#111827"
        contactEmail={doc.personal.email}
        showContact={showContact}
      />
    </div>
  );
}
