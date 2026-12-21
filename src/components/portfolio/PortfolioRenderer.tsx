import React, { useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Briefcase,
  Check,
  Copy,
  FolderGit2,
  Globe,
  GraduationCap,
  HeartHandshake,
  Languages,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { CVDocument, PortfolioThemeId } from '../../types/wemantche';
import { getPortfolioTemplateMeta } from '../../data/portfolioTemplates';

interface PortfolioRendererProps {
  doc: CVDocument;
  themeId: PortfolioThemeId;
  showContact?: boolean;
}

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getInitials(fullName: string): string {
  const parts = (fullName || 'CV').trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function getVisibleSections(doc: CVDocument) {
  const hidden = new Set(doc.hiddenSections || []);
  return {
    profile: !hidden.has('profile') && Boolean(doc.personal?.summary?.trim()),
    experiences: !hidden.has('experiences') && (doc.experiences?.length || 0) > 0,
    internships: !hidden.has('internships') && (doc.internships?.length || 0) > 0,
    projects: !hidden.has('projects') && (doc.projects?.length || 0) > 0,
    education: !hidden.has('education') && (doc.education?.length || 0) > 0,
    skills: !hidden.has('skills') && (doc.skills?.length || 0) > 0,
    languages: !hidden.has('languages') && (doc.languages?.length || 0) > 0,
    certifications: !hidden.has('certifications') && (doc.certifications?.length || 0) > 0,
    volunteering: !hidden.has('volunteering') && (doc.volunteering?.length || 0) > 0,
    achievements: !hidden.has('achievements') && (doc.achievements?.filter(Boolean).length || 0) > 0,
    publications: !hidden.has('publications') && (doc.publications?.filter(Boolean).length || 0) > 0,
    interests: !hidden.has('interests') && (doc.interests?.filter(Boolean).length || 0) > 0,
    references: !hidden.has('references') && Boolean(doc.references?.trim()),
  };
}

function CopyContactButton({
  value,
  label,
  icon: Icon,
  isDark,
}: {
  value: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  isDark?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className={`group flex items-center justify-between gap-3 w-full px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
        isDark
          ? 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-100'
          : 'border-[#DCE5F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33]'
      }`}
    >
      <span className="flex items-center gap-3 min-w-0">
        <Icon size={16} className={isDark ? 'text-sky-400 shrink-0' : 'text-[#0057B8] shrink-0'} />
        <span className="min-w-0">
          <span className={`block text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-[#64748B]'}`}>
            {label}
          </span>
          <span className="block text-sm font-medium truncate">{value}</span>
        </span>
      </span>
      <span className={`shrink-0 ${isDark ? 'text-slate-400' : 'text-[#64748B]'}`}>
        {copied ? <Check size={15} className="text-emerald-500" /> : <Copy size={14} />}
      </span>
    </button>
  );
}

export function PortfolioRenderer({
  doc,
  themeId,
  showContact = true,
}: PortfolioRendererProps) {
  const meta = getPortfolioTemplateMeta(themeId);
  const accent =
    doc.accentOverride && /^#[0-9a-fA-F]{6}$/.test(doc.accentOverride)
      ? doc.accentOverride
      : meta.defaultAccent;
  const visible = getVisibleSections(doc);
  const personal = doc.personal || ({} as CVDocument['personal']);
  const fullName = personal.fullName?.trim() || doc.docTitle || 'Portfolio';
  const headline = personal.title?.trim() || '';
  const summary = personal.summary?.trim() || '';
  const location = personal.location?.trim() || '';
  const email = showContact ? (personal.email || '').trim() : '';
  const phone = showContact ? (personal.phone || '').trim() : '';
  const linkedinUrl = safeExternalUrl(personal.linkedin);
  const websiteUrl = safeExternalUrl(personal.website);
  const photo = personal.photoDataUrl?.startsWith('data:image/') || personal.photoDataUrl?.startsWith('http')
    ? personal.photoDataUrl
    : null;
  const initials = getInitials(fullName);

  const navLinks = [
    visible.profile && { id: 'pf-about', label: 'Profil' },
    visible.experiences && { id: 'pf-experience', label: 'Expériences' },
    visible.projects && { id: 'pf-projects', label: 'Projets' },
    visible.skills && { id: 'pf-skills', label: 'Compétences' },
    visible.education && { id: 'pf-education', label: 'Formation' },
    (email || phone || linkedinUrl || websiteUrl) && { id: 'pf-contact', label: 'Contact' },
  ].filter(Boolean) as { id: string; label: string }[];

  // Shared inline accent style strictly for user-chosen dynamic hex color
  const accentText = { color: accent };
  const accentBg = { backgroundColor: accent };

  const renderAnchorNav = (isDark: boolean, containerClass = 'max-w-5xl mx-auto px-5 sm:px-8') => {
    if (navLinks.length === 0) return null;
    return (
      <nav
        aria-label="Sections du portfolio"
        className={`border-b ${
          isDark ? 'border-white/10 bg-[#080C14]/90' : 'border-[#E2E8F0] bg-white/80'
        } backdrop-blur-sm`}
      >
        <div className={`${containerClass} flex items-center gap-1 overflow-x-auto py-2.5 no-scrollbar`}>
          {navLinks.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isDark
                  ? 'text-slate-300 hover:text-white hover:bg-white/10'
                  : 'text-[#475569] hover:text-[#0B1F33] hover:bg-[#F1F5F9]'
              }`}
            >
              {link.label}
            </a>
          ))}
        </div>
      </nav>
    );
  };

  const renderAvatar = (sizeClass: string, isDark: boolean) =>
    photo ? (
      <img
        src={photo}
        alt={fullName}
        className={`${sizeClass} object-cover rounded-2xl shrink-0 border ${
          isDark ? 'border-white/15' : 'border-[#DCE5F0]'
        }`}
      />
    ) : (
      <div
        className={`${sizeClass} rounded-2xl shrink-0 flex items-center justify-center font-bold text-white tracking-tight`}
        style={accentBg}
      >
        {initials}
      </div>
    );

  // =========================================================================
  // THEME 3 — OBSIDIAN STUDIO (Dark Creative / Tech Portfolio)
  // =========================================================================
  if (themeId === 'obsidian-studio') {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#080C14] text-slate-100">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div className="space-y-5 max-w-2xl">
                {location && (
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-slate-400">
                    <MapPin size={13} style={accentText} />
                    <span>{location}</span>
                  </div>
                )}
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.05]">
                  {fullName}
                </h1>
                {headline && (
                  <p className="text-lg sm:text-xl font-medium" style={accentText}>
                    {headline}
                  </p>
                )}
                {visible.profile && (
                  <p id="pf-about" className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                    {summary}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {email && (
                    <a
                      href={`mailto:${email}`}
                      className="h-10 px-5 rounded-xl text-sm font-semibold text-[#080C14] inline-flex items-center gap-2 transition-opacity hover:opacity-90"
                      style={accentBg}
                    >
                      <Mail size={15} />
                      <span>Me contacter</span>
                    </a>
                  )}
                  {linkedinUrl && (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors"
                    >
                      <Linkedin size={15} />
                      <span>LinkedIn</span>
                      <ArrowUpRight size={14} className="text-slate-400" />
                    </a>
                  )}
                  {websiteUrl && (
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors"
                    >
                      <Globe size={15} />
                      <span>Site web</span>
                      <ArrowUpRight size={14} className="text-slate-400" />
                    </a>
                  )}
                </div>
              </div>
              {renderAvatar('w-28 h-28 sm:w-36 sm:h-36 text-3xl', true)}
            </div>
          </div>
        </section>

        {renderAnchorNav(true)}

        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-16">
          {/* Projects first for tech/creative portfolio impact */}
          {visible.projects && (
            <section id="pf-projects" className="space-y-6 scroll-mt-24">
              <div className="flex items-center gap-3">
                <FolderGit2 size={18} style={accentText} />
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Projets sélectionnés
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {doc.projects.map((proj) => (
                  <article
                    key={proj.id}
                    className="p-5 rounded-2xl bg-[#101724] border border-white/10 hover:border-white/25 transition-colors space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-bold text-white">{proj.title}</h3>
                      {proj.period && (
                        <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0">
                          {proj.period}
                        </span>
                      )}
                    </div>
                    {proj.role && (
                      <div className="text-xs font-medium" style={accentText}>
                        {proj.role}
                      </div>
                    )}
                    {proj.description && (
                      <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                        {proj.description}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Experiences */}
          {visible.experiences && (
            <section id="pf-experience" className="space-y-6 scroll-mt-24">
              <div className="flex items-center gap-3">
                <Briefcase size={18} style={accentText} />
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Parcours professionnel
                </h2>
              </div>
              <div className="divide-y divide-white/10 border-t border-b border-white/10">
                {doc.experiences.map((exp) => (
                  <div key={exp.id} className="py-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6">
                    <div className="md:col-span-3 space-y-1">
                      <div className="text-xs font-mono text-slate-400">{exp.period}</div>
                      {exp.location && (
                        <div className="text-xs text-slate-500">{exp.location}</div>
                      )}
                    </div>
                    <div className="md:col-span-9 space-y-2">
                      <div>
                        <h3 className="text-base font-bold text-white">{exp.role}</h3>
                        <div className="text-sm font-medium" style={accentText}>
                          {exp.company}
                        </div>
                      </div>
                      {exp.description && (
                        <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                          {exp.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Skills & Languages */}
          {(visible.skills || visible.languages || visible.certifications) && (
            <section id="pf-skills" className="grid grid-cols-1 lg:grid-cols-12 gap-8 scroll-mt-24">
              {visible.skills && (
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex items-center gap-3">
                    <Sparkles size={18} style={accentText} />
                    <h2 className="text-xl font-bold text-white">Compétences</h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {doc.skills.map((skill) => {
                      const pct = Math.max(20, Math.min(100, (Number(skill.level) || 3) * 20));
                      return (
                        <div
                          key={skill.id}
                          className="p-3.5 rounded-xl bg-[#101724] border border-white/10 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="font-medium text-white truncate">{skill.name}</span>
                            <span className="font-mono text-[11px] text-slate-400">{pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: accent }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="lg:col-span-5 space-y-6">
                {visible.languages && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <Languages size={17} style={accentText} />
                      <span>Langues</span>
                    </h2>
                    <div className="space-y-2">
                      {doc.languages.map((lang) => (
                        <div
                          key={lang.id}
                          className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#101724] border border-white/10 text-sm"
                        >
                          <span className="font-medium text-white">{lang.name}</span>
                          <span className="text-xs text-slate-400">{lang.level}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {visible.certifications && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <Award size={17} style={accentText} />
                      <span>Certifications</span>
                    </h2>
                    <div className="space-y-2">
                      {doc.certifications.map((cert) => (
                        <div
                          key={cert.id}
                          className="px-4 py-3 rounded-xl bg-[#101724] border border-white/10"
                        >
                          <div className="text-sm font-semibold text-white">{cert.title}</div>
                          <div className="text-xs text-slate-400">
                            {cert.issuer}
                            {cert.year ? ` · ${cert.year}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Education */}
          {visible.education && (
            <section id="pf-education" className="space-y-5 scroll-mt-24">
              <div className="flex items-center gap-3">
                <GraduationCap size={18} style={accentText} />
                <h2 className="text-xl sm:text-2xl font-bold text-white">Formation</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {doc.education.map((edu) => (
                  <div
                    key={edu.id}
                    className="p-5 rounded-2xl bg-[#101724] border border-white/10 space-y-1.5"
                  >
                    <div className="text-xs font-mono" style={accentText}>
                      {edu.year}
                    </div>
                    <h3 className="text-base font-bold text-white">{edu.degree}</h3>
                    <div className="text-sm text-slate-300">{edu.school}</div>
                    {edu.details && (
                      <p className="text-xs text-slate-400 pt-1 leading-relaxed">{edu.details}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Extra Achievements / Volunteering */}
          {(visible.achievements || visible.volunteering || visible.publications) && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {visible.achievements && (
                <div className="p-5 rounded-2xl bg-[#101724] border border-white/10 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Trophy size={16} style={accentText} />
                    <span>Distinctions & Réalisations</span>
                  </h3>
                  <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                    {doc.achievements.filter(Boolean).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {visible.volunteering && (
                <div className="p-5 rounded-2xl bg-[#101724] border border-white/10 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <HeartHandshake size={16} style={accentText} />
                    <span>Engagements</span>
                  </h3>
                  <div className="space-y-3">
                    {doc.volunteering.map((vol) => (
                      <div key={vol.id} className="text-sm">
                        <div className="font-semibold text-white">{vol.role}</div>
                        <div className="text-xs text-slate-400">
                          {vol.company} · {vol.period}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Contact */}
          {(email || phone || linkedinUrl || websiteUrl) && (
            <section
              id="pf-contact"
              className="p-6 sm:p-8 rounded-2xl bg-[#101724] border border-white/10 space-y-5 scroll-mt-24"
            >
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-bold text-white">Prendre contact</h2>
                <p className="text-sm text-slate-400">
                  Disponible pour échanger autour de nouvelles opportunités ou collaborations.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {email && <CopyContactButton value={email} label="E-mail" icon={Mail} isDark />}
                {phone && <CopyContactButton value={phone} label="Téléphone" icon={Phone} isDark />}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // THEME 2 — BENTO MODERNE (Structured Light Bento Grid)
  // =========================================================================
  if (themeId === 'bento-modern') {
    const stats = [
      { label: 'Expériences', value: doc.experiences?.length || 0 },
      { label: 'Projets', value: doc.projects?.length || 0 },
      { label: 'Compétences', value: doc.skills?.length || 0 },
      { label: 'Langues', value: doc.languages?.length || 0 },
    ].filter((s) => s.value > 0);

    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#EEF2F7] text-[#0B172A]">
        {renderAnchorNav(false, 'max-w-6xl mx-auto px-4 sm:px-6')}

        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-5">
          {/* Bento Hero Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-8 bg-white rounded-3xl border border-[#DCE5F0] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-6">
              {renderAvatar('w-24 h-24 sm:w-28 sm:h-28 text-2xl', false)}
              <div className="space-y-2.5 min-w-0">
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B172A] leading-tight">
                  {fullName}
                </h1>
                {headline && (
                  <p className="text-base sm:text-lg font-semibold" style={accentText}>
                    {headline}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] pt-1">
                  {location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} style={accentText} />
                      {location}
                    </span>
                  )}
                  {linkedinUrl && (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold hover:underline"
                      style={accentText}
                    >
                      <Linkedin size={13} />
                      LinkedIn
                    </a>
                  )}
                  {websiteUrl && (
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold hover:underline"
                      style={accentText}
                    >
                      <Globe size={13} />
                      Site web
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* KPI Stats Bento Tile */}
            <section className="lg:col-span-4 rounded-3xl p-6 text-white flex flex-col justify-between gap-4" style={accentBg}>
              <div className="text-xs font-semibold uppercase tracking-wider text-white/80">
                En un coup d’œil
              </div>
              <div className="grid grid-cols-2 gap-3">
                {stats.map((s) => (
                  <div key={s.label} className="rounded-2xl bg-white/15 px-3.5 py-3">
                    <div className="text-2xl font-extrabold font-mono tabular-nums">{s.value}</div>
                    <div className="text-[11px] text-white/85">{s.label}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* About + Contact Bento Row */}
          {(visible.profile || email || phone) && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {visible.profile && (
                <section
                  id="pf-about"
                  className={`${email || phone ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white rounded-3xl border border-[#DCE5F0] p-6 sm:p-7 space-y-3 scroll-mt-24`}
                >
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#64748B]">À propos</h2>
                  <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed">{summary}</p>
                </section>
              )}

              {(email || phone) && (
                <section
                  id="pf-contact"
                  className={`${visible.profile ? 'lg:col-span-5' : 'lg:col-span-12'} bg-white rounded-3xl border border-[#DCE5F0] p-6 sm:p-7 space-y-3 scroll-mt-24`}
                >
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#64748B]">Contact direct</h2>
                  <div className="space-y-2.5">
                    {email && <CopyContactButton value={email} label="E-mail" icon={Mail} />}
                    {phone && <CopyContactButton value={phone} label="Téléphone" icon={Phone} />}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Experiences + Skills Bento Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {visible.experiences && (
              <section
                id="pf-experience"
                className="lg:col-span-8 bg-white rounded-3xl border border-[#DCE5F0] p-6 sm:p-7 space-y-5 scroll-mt-24"
              >
                <h2 className="text-lg font-bold text-[#0B172A] flex items-center gap-2">
                  <Briefcase size={18} style={accentText} />
                  <span>Expériences professionnelles</span>
                </h2>
                <div className="space-y-4">
                  {doc.experiences.map((exp) => (
                    <article
                      key={exp.id}
                      className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <h3 className="text-sm sm:text-base font-bold text-[#0B172A]">{exp.role}</h3>
                        <span className="text-[11px] font-mono text-[#64748B] whitespace-nowrap">
                          {exp.period}
                        </span>
                      </div>
                      <div className="text-xs font-semibold" style={accentText}>
                        {exp.company}
                        {exp.location ? ` · ${exp.location}` : ''}
                      </div>
                      {exp.description && (
                        <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line pt-1">
                          {exp.description}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}

            <div className="lg:col-span-4 space-y-5">
              {visible.skills && (
                <section
                  id="pf-skills"
                  className="bg-white rounded-3xl border border-[#DCE5F0] p-6 space-y-4 scroll-mt-24"
                >
                  <h2 className="text-base font-bold text-[#0B172A] flex items-center gap-2">
                    <Sparkles size={17} style={accentText} />
                    <span>Compétences</span>
                  </h2>
                  <div className="space-y-2.5">
                    {doc.skills.map((skill) => {
                      const pct = Math.max(20, Math.min(100, (Number(skill.level) || 3) * 20));
                      return (
                        <div key={skill.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#0B172A]">{skill.name}</span>
                            <span className="font-mono text-[#64748B]">{pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: accent }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {visible.languages && (
                <section className="bg-white rounded-3xl border border-[#DCE5F0] p-6 space-y-3">
                  <h2 className="text-base font-bold text-[#0B172A] flex items-center gap-2">
                    <Languages size={17} style={accentText} />
                    <span>Langues</span>
                  </h2>
                  <div className="divide-y divide-[#F1F5F9] text-sm">
                    {doc.languages.map((lang) => (
                      <div key={lang.id} className="py-2 flex items-center justify-between gap-2">
                        <span className="font-medium text-[#0B172A]">{lang.name}</span>
                        <span className="text-xs text-[#64748B]">{lang.level}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {visible.certifications && (
                <section className="bg-white rounded-3xl border border-[#DCE5F0] p-6 space-y-3">
                  <h2 className="text-base font-bold text-[#0B172A] flex items-center gap-2">
                    <Award size={17} style={accentText} />
                    <span>Certifications</span>
                  </h2>
                  <div className="space-y-2.5 text-sm">
                    {doc.certifications.map((cert) => (
                      <div key={cert.id}>
                        <div className="font-semibold text-[#0B172A]">{cert.title}</div>
                        <div className="text-xs text-[#64748B]">
                          {cert.issuer}
                          {cert.year ? ` · ${cert.year}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>

          {/* Projects + Education Bento Row */}
          {visible.projects && (
            <section
              id="pf-projects"
              className="bg-white rounded-3xl border border-[#DCE5F0] p-6 sm:p-7 space-y-4 scroll-mt-24"
            >
              <h2 className="text-lg font-bold text-[#0B172A] flex items-center gap-2">
                <FolderGit2 size={18} style={accentText} />
                <span>Projets réalisés</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {doc.projects.map((proj) => (
                  <article
                    key={proj.id}
                    className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0B172A]">{proj.title}</h3>
                      {proj.period && (
                        <span className="text-[11px] font-mono text-[#64748B] shrink-0">{proj.period}</span>
                      )}
                    </div>
                    {proj.role && (
                      <div className="text-xs font-medium" style={accentText}>{proj.role}</div>
                    )}
                    {proj.description && (
                      <p className="text-xs text-[#475569] leading-relaxed">{proj.description}</p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {visible.education && (
            <section
              id="pf-education"
              className="bg-white rounded-3xl border border-[#DCE5F0] p-6 sm:p-7 space-y-4 scroll-mt-24"
            >
              <h2 className="text-lg font-bold text-[#0B172A] flex items-center gap-2">
                <GraduationCap size={18} style={accentText} />
                <span>Formation</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {doc.education.map((edu) => (
                  <div key={edu.id} className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                    <div className="text-xs font-mono" style={accentText}>{edu.year}</div>
                    <h3 className="text-sm font-bold text-[#0B172A]">{edu.degree}</h3>
                    <div className="text-xs text-[#475569]">{edu.school}</div>
                    {edu.details && <p className="text-xs text-[#64748B] pt-1">{edu.details}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // THEME 4 — WARM MINIMAL (Calm Ivory Editorial Single-Column)
  // =========================================================================
  if (themeId === 'warm-minimal') {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#FAF7F2] text-[#1F1B16]">
        {renderAnchorNav(false, 'max-w-3xl mx-auto px-5 sm:px-8')}

        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-14">
          <header className="space-y-5 border-b border-[#E5DDD0] pb-10">
            <div className="flex items-start justify-between gap-6">
              <div className="space-y-3">
                <h1 className="font-serif text-4xl sm:text-5xl font-bold tracking-tight text-[#1F1B16] leading-tight">
                  {fullName}
                </h1>
                {headline && (
                  <p className="text-lg font-medium" style={accentText}>
                    {headline}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#6E6356] pt-1">
                  {location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} />
                      {location}
                    </span>
                  )}
                  {linkedinUrl && (
                    <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      LinkedIn
                    </a>
                  )}
                  {websiteUrl && (
                    <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      Site web
                    </a>
                  )}
                </div>
              </div>
              {photo && (
                <img
                  src={photo}
                  alt={fullName}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border border-[#E5DDD0] shrink-0"
                />
              )}
            </div>
            {visible.profile && (
              <p id="pf-about" className="font-serif text-base sm:text-lg text-[#3D352B] leading-relaxed pt-2">
                {summary}
              </p>
            )}
          </header>

          {visible.experiences && (
            <section id="pf-experience" className="space-y-6 scroll-mt-24">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em]" style={accentText}>
                Expériences
              </h2>
              <div className="space-y-8">
                {doc.experiences.map((exp) => (
                  <article key={exp.id} className="space-y-1.5">
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                      <h3 className="font-serif text-xl font-bold text-[#1F1B16]">{exp.role}</h3>
                      <span className="text-xs font-mono text-[#7C7164]">{exp.period}</span>
                    </div>
                    <div className="text-sm font-medium text-[#5B5044]">
                      {exp.company}
                      {exp.location ? ` — ${exp.location}` : ''}
                    </div>
                    {exp.description && (
                      <p className="text-sm text-[#3D352B] leading-relaxed whitespace-pre-line pt-1">
                        {exp.description}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {visible.projects && (
            <section id="pf-projects" className="space-y-6 border-t border-[#E5DDD0] pt-12 scroll-mt-24">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em]" style={accentText}>
                Projets
              </h2>
              <div className="space-y-6">
                {doc.projects.map((proj) => (
                  <article key={proj.id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-lg font-bold text-[#1F1B16]">{proj.title}</h3>
                      {proj.period && <span className="text-xs font-mono text-[#7C7164]">{proj.period}</span>}
                    </div>
                    {proj.role && <div className="text-xs text-[#6E6356]">{proj.role}</div>}
                    {proj.description && (
                      <p className="text-sm text-[#3D352B] leading-relaxed">{proj.description}</p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {visible.education && (
            <section id="pf-education" className="space-y-5 border-t border-[#E5DDD0] pt-12 scroll-mt-24">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em]" style={accentText}>
                Formation
              </h2>
              <div className="space-y-4">
                {doc.education.map((edu) => (
                  <div key={edu.id} className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#1F1B16]">{edu.degree}</h3>
                      <div className="text-sm text-[#5B5044]">{edu.school}</div>
                    </div>
                    <span className="text-xs font-mono text-[#7C7164] shrink-0">{edu.year}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(visible.skills || visible.languages || visible.certifications) && (
            <section id="pf-skills" className="grid grid-cols-1 sm:grid-cols-2 gap-8 border-t border-[#E5DDD0] pt-12 scroll-mt-24">
              {visible.skills && (
                <div className="space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-[0.2em]" style={accentText}>
                    Compétences
                  </h2>
                  <p className="text-sm text-[#3D352B] leading-loose">
                    {doc.skills.map((s) => s.name).join(' · ')}
                  </p>
                </div>
              )}
              {visible.languages && (
                <div className="space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-[0.2em]" style={accentText}>
                    Langues
                  </h2>
                  <ul className="space-y-1 text-sm text-[#3D352B]">
                    {doc.languages.map((l) => (
                      <li key={l.id}>
                        <span className="font-semibold">{l.name}</span> — {l.level}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {(email || phone) && (
            <section id="pf-contact" className="space-y-4 border-t border-[#E5DDD0] pt-12 scroll-mt-24">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em]" style={accentText}>
                Contact
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {email && <CopyContactButton value={email} label="E-mail" icon={Mail} />}
                {phone && <CopyContactButton value={phone} label="Téléphone" icon={Phone} />}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // THEME 1 — EDITORIAL NAVY (Default Executive Web Portfolio)
  // =========================================================================
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F6F8FB] text-[#0B1F33]">
      {/* Executive Hero Band */}
      <section className="bg-white border-b border-[#DCE5F0]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl">
              <div className="h-1 w-14 rounded-full" style={accentBg} />
              <h1 className="font-serif text-4xl sm:text-5xl font-bold tracking-tight text-[#0B1F33] leading-[1.08]">
                {fullName}
              </h1>
              {headline && (
                <p className="text-lg sm:text-xl font-medium" style={accentText}>
                  {headline}
                </p>
              )}
              {visible.profile && (
                <p id="pf-about" className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-xl">
                  {summary}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="h-10 px-5 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
                    style={accentBg}
                  >
                    <Mail size={15} />
                    <span>Me contacter</span>
                  </a>
                )}
                {location && (
                  <span className="text-xs font-medium text-[#5B7083] inline-flex items-center gap-1.5 px-2">
                    <MapPin size={14} style={accentText} />
                    {location}
                  </span>
                )}
                {linkedinUrl && (
                  <a
                    href={linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-4 rounded-xl border border-[#DCE5F0] hover:bg-[#F8FAFC] text-sm font-semibold text-[#0B1F33] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Linkedin size={15} style={accentText} />
                    <span>LinkedIn</span>
                  </a>
                )}
                {websiteUrl && (
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-4 rounded-xl border border-[#DCE5F0] hover:bg-[#F8FAFC] text-sm font-semibold text-[#0B1F33] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Globe size={15} style={accentText} />
                    <span>Portfolio</span>
                  </a>
                )}
              </div>
            </div>
            {renderAvatar('w-28 h-28 sm:w-36 sm:h-36 text-3xl', false)}
          </div>
        </div>
      </section>

      {renderAnchorNav(false)}

      {/* Main 12-Col Editorial Body */}
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-12">
          {visible.experiences && (
            <section id="pf-experience" className="space-y-6 scroll-mt-24">
              <div className="flex items-center justify-between border-b border-[#DCE5F0] pb-2.5">
                <h2 className="text-lg font-bold text-[#0B1F33] flex items-center gap-2">
                  <Briefcase size={18} style={accentText} />
                  <span>Expériences professionnelles</span>
                </h2>
              </div>
              <div className="space-y-6">
                {doc.experiences.map((exp) => (
                  <article
                    key={exp.id}
                    className="relative pl-5 border-l-2 space-y-1.5"
                    style={{ borderColor: accent }}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                      <h3 className="text-base font-bold text-[#0B1F33]">{exp.role}</h3>
                      <span className="text-xs font-mono text-[#64748B] shrink-0">{exp.period}</span>
                    </div>
                    <div className="text-sm font-semibold" style={accentText}>
                      {exp.company}
                      {exp.location ? ` · ${exp.location}` : ''}
                    </div>
                    {exp.description && (
                      <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line pt-1">
                        {exp.description}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {visible.projects && (
            <section id="pf-projects" className="space-y-5 scroll-mt-24">
              <div className="border-b border-[#DCE5F0] pb-2.5">
                <h2 className="text-lg font-bold text-[#0B1F33] flex items-center gap-2">
                  <FolderGit2 size={18} style={accentText} />
                  <span>Projets & Réalisations</span>
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {doc.projects.map((proj) => (
                  <article
                    key={proj.id}
                    className="p-5 rounded-2xl bg-white border border-[#DCE5F0] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0B1F33]">{proj.title}</h3>
                      {proj.period && (
                        <span className="text-[11px] font-mono text-[#64748B] shrink-0">{proj.period}</span>
                      )}
                    </div>
                    {proj.role && (
                      <div className="text-xs font-medium" style={accentText}>{proj.role}</div>
                    )}
                    {proj.description && (
                      <p className="text-xs text-[#475569] leading-relaxed whitespace-pre-line">
                        {proj.description}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {visible.education && (
            <section id="pf-education" className="space-y-5 scroll-mt-24">
              <div className="border-b border-[#DCE5F0] pb-2.5">
                <h2 className="text-lg font-bold text-[#0B1F33] flex items-center gap-2">
                  <GraduationCap size={18} style={accentText} />
                  <span>Formation académique</span>
                </h2>
              </div>
              <div className="space-y-4">
                {doc.education.map((edu) => (
                  <div key={edu.id} className="p-4 rounded-2xl bg-white border border-[#DCE5F0] space-y-1">
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                      <h3 className="text-sm font-bold text-[#0B1F33]">{edu.degree}</h3>
                      <span className="text-xs font-mono shrink-0" style={accentText}>{edu.year}</span>
                    </div>
                    <div className="text-xs font-medium text-[#475569]">{edu.school}</div>
                    {edu.details && <p className="text-xs text-[#64748B] pt-1">{edu.details}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {visible.achievements && (
            <section className="space-y-4">
              <div className="border-b border-[#DCE5F0] pb-2.5">
                <h2 className="text-lg font-bold text-[#0B1F33] flex items-center gap-2">
                  <Trophy size={18} style={accentText} />
                  <span>Distinctions</span>
                </h2>
              </div>
              <ul className="space-y-2 text-sm text-[#475569] list-disc pl-5">
                {doc.achievements.filter(Boolean).map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Side Column */}
        <aside className="lg:col-span-4 space-y-6">
          {visible.skills && (
            <section
              id="pf-skills"
              className="bg-white rounded-2xl border border-[#DCE5F0] p-5 space-y-4 scroll-mt-24"
            >
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0B1F33]">
                Compétences
              </h2>
              <div className="space-y-3">
                {doc.skills.map((skill) => {
                  const pct = Math.max(20, Math.min(100, (Number(skill.level) || 3) * 20));
                  return (
                    <div key={skill.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0B1F33]">{skill.name}</span>
                        <span className="font-mono text-[#64748B]">{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: accent }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {visible.languages && (
            <section className="bg-white rounded-2xl border border-[#DCE5F0] p-5 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0B1F33] flex items-center gap-2">
                <Languages size={15} style={accentText} />
                <span>Langues</span>
              </h2>
              <div className="divide-y divide-[#F1F5F9] text-xs">
                {doc.languages.map((lang) => (
                  <div key={lang.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0B1F33]">{lang.name}</span>
                    <span className="text-[#64748B]">{lang.level}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {visible.certifications && (
            <section className="bg-white rounded-2xl border border-[#DCE5F0] p-5 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0B1F33] flex items-center gap-2">
                <Award size={15} style={accentText} />
                <span>Certifications</span>
              </h2>
              <div className="space-y-2.5 text-xs">
                {doc.certifications.map((cert) => (
                  <div key={cert.id}>
                    <div className="font-semibold text-[#0B1F33]">{cert.title}</div>
                    <div className="text-[#64748B]">
                      {cert.issuer}
                      {cert.year ? ` · ${cert.year}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {visible.interests && (
            <section className="bg-white rounded-2xl border border-[#DCE5F0] p-5 space-y-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0B1F33]">
                Centres d’intérêt
              </h2>
              <p className="text-xs text-[#475569] leading-relaxed">
                {doc.interests.filter(Boolean).join(' · ')}
              </p>
            </section>
          )}

          {(email || phone) && (
            <section id="pf-contact" className="space-y-2.5 scroll-mt-24">
              {email && <CopyContactButton value={email} label="E-mail" icon={Mail} />}
              {phone && <CopyContactButton value={phone} label="Téléphone" icon={Phone} />}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
