import React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Camera,
  FileText,
  Flag,
  Globe,
  GraduationCap,
  Heart,
  Layers,
  Mail,
  MapPin,
  Palette,
  Phone,
  PieChart,
  Sparkles,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { CVDocument, CVSectionKey, CVTemplate } from '../../types/wemantche';
import { ALL_CV_SECTIONS, CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';

interface CVRendererProps {
  doc: CVDocument;
  templateOverride?: CVTemplate;
  className?: string;
}

function getFontFamily(fontKey: string) {
  switch (fontKey) {
    case 'playfair':
    case 'lora':
      return '"Lora", Georgia, serif';
    case 'plex':
      return '"JetBrains Mono", ui-monospace, monospace';
    case 'jakarta':
    default:
      return '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif';
  }
}

function splitNameParts(fullName: string): { first: string; rest: string } {
  const clean = (fullName || 'Nom Prénom').trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return { first: clean, rest: '' };
  return { first: parts[0], rest: parts.slice(1).join(' ') };
}

function parseLanguagePercent(level: string, index: number): number {
  const numMatch = level.match(/(\d{2,3})\s*%/);
  if (numMatch) {
    const val = Number(numMatch[1]);
    return Math.max(15, Math.min(100, val));
  }
  const low = level.toLowerCase();
  if (
    low.includes('maternel') ||
    low.includes('natif') ||
    low.includes('c2') ||
    low.includes('courant') ||
    low.includes('bilingue')
  ) {
    return 100;
  }
  if (low.includes('c1') || low.includes('avancé')) return 85;
  if (low.includes('b2') || low.includes('professionnel')) return 75;
  if (low.includes('b1') || low.includes('intermédiaire')) return 65;
  if (low.includes('a2') || low.includes('élémentaire')) return 45;
  if (low.includes('a1') || low.includes('notion')) return 30;
  return [100, 75, 65][index % 3];
}

function parseReferences(raw: string): { name: string; detail: string; meta: string }[] {
  const lines = (raw || '')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.slice(0, 3).map((line) => {
    const parts = line.split(/[·|—]+/).map((p) => p.trim()).filter(Boolean);
    return {
      name: parts[0] || line,
      detail: parts[1] || '',
      meta: parts.slice(2).join(' · '),
    };
  });
}

function splitDescriptionBullets(desc: string): string[] {
  const raw = (desc || '').trim();
  if (!raw) return [];
  const byLines = raw
    .split(/\n+/)
    .map((s) => s.replace(/^[•\-–]\s*/, '').trim())
    .filter(Boolean);
  if (byLines.length > 1) return byLines;
  const sentences = raw
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return sentences.slice(0, 3);
}

function hasSectionContent(doc: CVDocument, key: CVSectionKey): boolean {
  switch (key) {
    case 'profile':
      return Boolean(doc.personal.summary?.trim());
    case 'experiences':
      return doc.experiences.length > 0;
    case 'education':
      return doc.education.length > 0;
    case 'skills':
      return doc.skills.length > 0;
    case 'languages':
      return doc.languages.length > 0;
    case 'certifications':
      return doc.certifications.length > 0;
    case 'projects':
      return doc.projects.length > 0;
    case 'internships':
      return doc.internships.length > 0;
    case 'volunteering':
      return doc.volunteering.length > 0;
    case 'publications':
      return doc.publications.some((p) => Boolean(p.trim()));
    case 'achievements':
      return doc.achievements.some((a) => Boolean(a.trim()));
    case 'interests':
      return doc.interests.some((i) => Boolean(i.trim()));
    case 'references':
      return Boolean(doc.references?.trim());
    default:
      return false;
  }
}

function getOrderedActiveSections(doc: CVDocument): CVSectionKey[] {
  const hidden = new Set(doc.hiddenSections || []);
  const order = Array.isArray(doc.sectionOrder) ? doc.sectionOrder : [];
  const seen = new Set<CVSectionKey>();
  const active: CVSectionKey[] = [];

  for (const key of order) {
    if (!seen.has(key) && !hidden.has(key) && hasSectionContent(doc, key)) {
      seen.add(key);
      active.push(key);
    }
  }
  for (const key of ALL_CV_SECTIONS) {
    if (!seen.has(key) && !hidden.has(key) && hasSectionContent(doc, key)) {
      seen.add(key);
      active.push(key);
    }
  }
  return active;
}

function filterOrderedKeys(
  ordered: CVSectionKey[],
  allowed: CVSectionKey[]
): CVSectionKey[] {
  const allowedSet = new Set(allowed);
  return ordered.filter((k) => allowedSet.has(k));
}

function CircularRing({
  percent,
  label,
  strokeColor,
  trackColor,
  textColor,
  labelColor,
  labelTop = true,
}: {
  percent: number;
  label: string;
  strokeColor: string;
  trackColor: string;
  textColor: string;
  labelColor: string;
  labelTop?: boolean;
}) {
  const r = 15;
  const c = 2 * Math.PI * r;
  const offset = c - (percent / 100) * c;

  return (
    <div className="flex flex-col items-center gap-1 text-center">
      {labelTop && (
        <span
          className="text-[8px] font-medium truncate max-w-[54px]"
          style={{ color: labelColor }}
        >
          {label}
        </span>
      )}
      <div className="relative w-10 h-10 flex items-center justify-center">
        <svg viewBox="0 0 38 38" className="w-10 h-10 -rotate-90">
          <circle
            cx="19"
            cy="19"
            r={r}
            fill="none"
            stroke={trackColor}
            strokeWidth="3.2"
          />
          <circle
            cx="19"
            cy="19"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
          />
        </svg>
        <span
          className="absolute text-[7.5px] font-bold font-mono tabular-nums"
          style={{ color: textColor }}
        >
          {percent}%
        </span>
      </div>
      {!labelTop && (
        <span
          className="text-[8px] font-medium truncate max-w-[54px]"
          style={{ color: labelColor }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

export function CVRenderer({
  doc,
  templateOverride,
  className = '',
}: CVRendererProps) {
  const template =
    templateOverride ||
    CV_TEMPLATES.find((t) => t.id === doc.templateId) ||
    DEFAULT_CV_TEMPLATE;

  const accent = doc.accentOverride || template.vars.accent || '#0057B8';
  const fontFamily = getFontFamily(template.vars.font);

  const initials = (doc.personal.fullName || 'WM')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const { first: firstName, rest: lastName } = splitNameParts(doc.personal.fullName);
  const refs = parseReferences(doc.references);
  const activeSections = getOrderedActiveSections(doc);
  const isDense = activeSections.length >= 8;

  const cleanPublications = doc.publications.filter((p) => p.trim());
  const cleanAchievements = doc.achievements.filter((a) => a.trim());
  const cleanInterests = doc.interests.filter((i) => i.trim());

  const renderAvatarImage = (
    imgClass: string,
    fallbackBg: string,
    fallbackFg: string,
    extraStyle?: React.CSSProperties
  ) =>
    doc.personal.photoDataUrl ? (
      <img
        src={doc.personal.photoDataUrl}
        alt={doc.personal.fullName || 'Portrait'}
        className={`${imgClass} object-cover`}
        style={extraStyle}
        referrerPolicy="no-referrer"
      />
    ) : (
      <div
        className={`${imgClass} flex items-center justify-center font-extrabold tracking-tight`}
        style={{ backgroundColor: fallbackBg, color: fallbackFg, ...extraStyle }}
      >
        {initials}
      </div>
    );

  /* ============================================================================
     MODÈLE 1 : MATHEW GOLD (Anthracite #1E1F24 & Or #F7C600)
     ============================================================================ */
  if (template.layout === 'mathew-gold') {
    const contactRows = [
      { label: 'Téléphone', val: doc.personal.phone, Icon: Phone },
      { label: 'E-mail', val: doc.personal.email, Icon: Mail },
      {
        label: 'Site web',
        val: doc.personal.website || doc.personal.linkedin || '',
        Icon: Globe,
      },
      { label: 'Adresse', val: doc.personal.location, Icon: MapPin },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'education',
      'languages',
      'certifications',
      'interests',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
      'skills',
    ]);

    const renderGoldBadge = (title: string) => (
      <span
        className="inline-block px-3.5 py-0.5 rounded-r-full rounded-tl-md text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#111216]"
        style={{ backgroundColor: accent }}
      >
        {title}
      </span>
    );

    const renderMathewAsideSection = (key: CVSectionKey) => {
      switch (key) {
        case 'education':
          return (
            <div key={key}>
              <div className="px-4 mb-2">{renderGoldBadge('Formation')}</div>
              <div className="px-4 space-y-2">
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id} className="leading-snug">
                    <div className="text-[8.5px] font-extrabold uppercase text-white">
                      {edu.degree}
                    </div>
                    <div className="text-[7.5px] text-white/80">{edu.school}</div>
                    <div className="text-[7.5px] font-mono text-white/65 tabular-nums">
                      {edu.year}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        case 'languages':
          return (
            <div key={key}>
              <div className="px-4 mb-2">{renderGoldBadge('Langues')}</div>
              <div className="px-4 space-y-1">
                {doc.languages.slice(0, 4).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2 text-[8px]"
                  >
                    <span className="font-bold text-white truncate">{l.name}</span>
                    <span className="text-white/70 shrink-0">{l.level}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        case 'certifications':
          return (
            <div key={key}>
              <div className="px-4 mb-2">{renderGoldBadge('Certifications')}</div>
              <div className="px-4 space-y-1.5">
                {doc.certifications.slice(0, 3).map((c) => (
                  <div key={c.id} className="leading-snug">
                    <div className="text-[8px] font-bold text-white">{c.title}</div>
                    <div className="text-[7.5px] text-white/70">
                      {c.issuer}
                      {c.year ? ` · ${c.year}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        case 'interests':
          return (
            <div key={key}>
              <div className="px-4 mb-2">{renderGoldBadge('Intérêts')}</div>
              <div className="px-4 flex flex-wrap gap-1.5">
                {cleanInterests.slice(0, 5).map((item, i) => (
                  <span
                    key={i}
                    className="text-[7.5px] px-2 py-0.5 rounded bg-white/10 text-white/90"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          );
        case 'references':
          return (
            <div key={key}>
              <div className="px-4 mb-2">{renderGoldBadge('Références')}</div>
              <div className="px-4 space-y-2">
                {refs.map((r, i) => (
                  <div key={i} className="leading-snug">
                    <div className="text-[8.5px] font-bold text-white">{r.name}</div>
                    {r.detail && (
                      <div className="text-[7.5px] text-white/80">{r.detail}</div>
                    )}
                    {r.meta && (
                      <div className="text-[7px] text-white/65">{r.meta}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        default:
          return null;
      }
    };

    const renderMathewExperienceRows = (
      title: string,
      items: {
        id: string;
        period?: string;
        heading: string;
        sub?: string;
        desc?: string;
      }[]
    ) => (
      <section className={isDense ? 'mb-3' : 'mb-4'}>
        <div className="mb-2">{renderGoldBadge(title)}</div>
        <div className={isDense ? 'space-y-2' : 'space-y-2.5'}>
          {items.map((item) => (
            <div key={item.id} className="grid grid-cols-12 gap-2 items-start">
              <div className="col-span-3 text-[7.5px] font-semibold text-[#1E1F24] font-mono tabular-nums pt-0.5">
                {item.period || '—'}
              </div>
              <div className="col-span-9 min-w-0">
                <div className="text-[8.5px] font-extrabold uppercase text-[#111216] leading-tight">
                  {item.heading}
                </div>
                {item.sub && (
                  <div className="text-[7.5px] font-semibold text-[#374151] mt-0.5">
                    {item.sub}
                  </div>
                )}
                {item.desc && (
                  <p className="text-[7.5px] leading-relaxed text-[#6B7280] mt-0.5">
                    {item.desc}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    );

    const renderMathewMainSection = (key: CVSectionKey) => {
      switch (key) {
        case 'profile':
          return (
            <section key={key} className={isDense ? 'mb-3' : 'mb-4'}>
              <div className="mb-1.5">{renderGoldBadge('À propos')}</div>
              <p className="text-[8px] leading-relaxed text-[#4B5563]">
                {doc.personal.summary}
              </p>
            </section>
          );
        case 'experiences':
          return (
            <React.Fragment key={key}>
              {renderMathewExperienceRows(
                'Expérience professionnelle',
                doc.experiences.slice(0, 4).map((e) => ({
                  id: e.id,
                  period: e.period,
                  heading: e.role,
                  sub: `${e.company}${e.location ? ` / ${e.location}` : ''}`,
                  desc: e.description,
                }))
              )}
            </React.Fragment>
          );
        case 'internships':
          return (
            <React.Fragment key={key}>
              {renderMathewExperienceRows(
                'Stages',
                doc.internships.slice(0, 3).map((e) => ({
                  id: e.id,
                  period: e.period,
                  heading: e.role,
                  sub: `${e.company}${e.location ? ` / ${e.location}` : ''}`,
                  desc: e.description,
                }))
              )}
            </React.Fragment>
          );
        case 'projects':
          return (
            <React.Fragment key={key}>
              {renderMathewExperienceRows(
                'Projets',
                doc.projects.slice(0, 3).map((p) => ({
                  id: p.id,
                  period: p.period,
                  heading: p.title,
                  sub: p.role,
                  desc: p.description,
                }))
              )}
            </React.Fragment>
          );
        case 'volunteering':
          return (
            <React.Fragment key={key}>
              {renderMathewExperienceRows(
                'Bénévolat',
                doc.volunteering.slice(0, 3).map((v) => ({
                  id: v.id,
                  period: v.period,
                  heading: v.role,
                  sub: `${v.company}${v.location ? ` / ${v.location}` : ''}`,
                  desc: v.description,
                }))
              )}
            </React.Fragment>
          );
        case 'achievements':
          return (
            <section key={key} className={isDense ? 'mb-3' : 'mb-4'}>
              <div className="mb-1.5">{renderGoldBadge('Réalisations')}</div>
              <ul className="space-y-1 text-[8px] text-[#374151] pl-3">
                {cleanAchievements.slice(0, 4).map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'publications':
          return (
            <section key={key} className={isDense ? 'mb-3' : 'mb-4'}>
              <div className="mb-1.5">{renderGoldBadge('Publications')}</div>
              <ul className="space-y-1 text-[8px] text-[#374151] pl-3">
                {cleanPublications.slice(0, 4).map((p, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'skills':
          return (
            <section key={key} className={isDense ? 'mb-2' : 'pt-1 mb-2'}>
              <div className="mb-2">{renderGoldBadge('Compétences')}</div>
              <div className="grid grid-cols-2 gap-x-5 gap-y-2 pl-4">
                {doc.skills.slice(0, 8).map((sk) => {
                  const pct = Math.min(100, Math.max(30, sk.level * 20));
                  return (
                    <div key={sk.id} className="space-y-1">
                      <div className="text-[8px] font-medium text-[#374151] truncate">
                        {sk.name}
                      </div>
                      <div className="w-full h-[3px] bg-[#1E1F24] overflow-hidden flex">
                        <div
                          className="h-full"
                          style={{ width: `${pct}%`, backgroundColor: accent }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet bg-white text-[#1E1F24] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] flex ${className}`}
        style={{ fontFamily }}
      >
        {/* Left Charcoal Column (36%) */}
        <aside className="w-[36%] shrink-0 bg-white flex flex-col">
          <div
            className="relative h-[168px] w-full overflow-hidden rounded-br-[88px] bg-[#111216] shrink-0"
            style={{ boxShadow: '0 4px 0 #FFFFFF' }}
          >
            {renderAvatarImage(
              'w-full h-full grayscale contrast-110 text-3xl',
              '#16171C',
              '#FFFFFF'
            )}
          </div>

          <div className="h-2.5 bg-white shrink-0" />

          <div className="flex-1 bg-[#1E1F24] text-white rounded-tr-[76px] pt-6 pb-4 flex flex-col justify-between">
            <div className={isDense ? 'space-y-3' : 'space-y-4'}>
              {asideOrder.map(renderMathewAsideSection)}
            </div>

            {contactRows.length > 0 && (
              <div className="space-y-1.5 pt-3">
                {contactRows.map((row) => {
                  const Icon = row.Icon;
                  return (
                    <div
                      key={row.label}
                      className="flex items-stretch gap-2 pr-3"
                      style={{
                        background: `linear-gradient(90deg, ${accent}24 0%, ${accent}0D 75%, transparent 100%)`,
                      }}
                    >
                      <span
                        className="w-8 shrink-0 rounded-r-full flex items-center justify-center py-1 text-[#111216]"
                        style={{ backgroundColor: accent }}
                      >
                        <Icon size={9} strokeWidth={2.4} />
                      </span>
                      <div className="py-1 min-w-0 leading-tight">
                        <div className="text-[8px] font-bold text-white">
                          {row.label}
                        </div>
                        <div className="text-[7.5px] text-white/80 truncate">
                          {row.val}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Right White Main Column (64%) */}
        <div className="flex-1 min-w-0 bg-white relative px-5 pb-5 flex flex-col">
          <header className="relative pt-8 pb-4 shrink-0">
            <div
              aria-hidden="true"
              className="absolute top-0 left-2 w-12 h-22 rounded-b-full"
              style={{ backgroundColor: accent }}
            />
            <div className="relative z-10 pl-3">
              <h1 className="text-[22px] font-extrabold uppercase tracking-tight leading-none text-[#111216]">
                {firstName}
              </h1>
              {lastName && (
                <div className="text-[18px] font-light uppercase tracking-[0.06em] leading-tight text-[#1E1F24] mt-0.5">
                  {lastName}
                </div>
              )}
              <p className="text-[8.5px] font-medium uppercase tracking-[0.2em] text-[#4B5563] mt-1">
                {doc.personal.title}
              </p>
            </div>
          </header>

          <div className="flex-1 flex flex-col justify-start">
            {mainOrder.map(renderMathewMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 2 : JONATHAN NAVY (Arche Marine #1D3557 & Blanc)
     ============================================================================ */
  if (template.layout === 'jonathan-navy') {
    const contactRows = [
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
      { val: doc.personal.location, Icon: MapPin },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'profile',
      'skills',
      'certifications',
      'interests',
      'languages',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'experiences',
      'internships',
      'projects',
      'education',
      'volunteering',
      'achievements',
      'publications',
      'references',
    ]);

    const renderNavyAsideSection = (key: CVSectionKey) => {
      switch (key) {
        case 'profile':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold tracking-tight text-white mb-1">
                À propos
              </h3>
              <p className="text-[7.5px] leading-relaxed text-white/90">
                {doc.personal.summary}
              </p>
            </section>
          );
        case 'skills':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold tracking-tight text-white mb-1">
                Compétences
              </h3>
              <ul className="space-y-1 text-[7.5px] text-white/90">
                {doc.skills.slice(0, 7).map((sk) => (
                  <li key={sk.id} className="flex items-start gap-1.5">
                    <span className="text-white/75">•</span>
                    <span>{sk.name}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'certifications':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold tracking-tight text-white mb-1">
                Certifications
              </h3>
              <ul className="space-y-1 text-[7.5px] text-white/90">
                {doc.certifications.slice(0, 3).map((c) => (
                  <li key={c.id} className="leading-snug">
                    <div className="font-bold text-white">{c.title}</div>
                    <div className="text-white/75">
                      {c.issuer}
                      {c.year ? ` · ${c.year}` : ''}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'interests':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold tracking-tight text-white mb-1">
                Intérêts
              </h3>
              <div className="flex flex-wrap gap-1">
                {cleanInterests.slice(0, 5).map((item, i) => (
                  <span
                    key={i}
                    className="text-[7px] px-1.5 py-0.5 rounded bg-white/15 text-white/95"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </section>
          );
        case 'languages':
          return null; // Rendered at bottom of dome with signature circular rings
        default:
          return null;
      }
    };

    const renderNavyPill = (label: string) => (
      <div
        className="rounded-l-full border border-r-0 px-3.5 py-0.5 mb-2 text-[10.5px] font-extrabold tracking-tight"
        style={{ borderColor: '#CBD5E1', color: accent }}
      >
        {label}
      </div>
    );

    const renderNavyTimedBlock = (
      title: string,
      entries: { id: string; title: string; subtitle: string; period?: string; desc?: string }[]
    ) => (
      <section>
        {renderNavyPill(title)}
        <div className="space-y-2 pr-5">
          {entries.map((entry) => {
            const bullets = entry.desc ? splitDescriptionBullets(entry.desc) : [];
            return (
              <div key={entry.id}>
                <div className="text-[8px] font-bold text-[#111827]">{entry.title}</div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[9px] font-extrabold text-[#111827]">
                    {entry.subtitle}
                  </span>
                  {entry.period && (
                    <span className="text-[7.5px] font-bold font-mono tabular-nums text-[#1F2937] shrink-0">
                      {entry.period}
                    </span>
                  )}
                </div>
                {bullets.length > 0 && (
                  <ul className="mt-0.5 space-y-0.5 text-[7.5px] text-[#4B5563]">
                    {bullets.slice(0, 2).map((b, bi) => (
                      <li key={bi} className="flex items-start gap-1.5">
                        <span>•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );

    const renderNavyMainSection = (key: CVSectionKey) => {
      switch (key) {
        case 'experiences':
          return (
            <React.Fragment key={key}>
              {renderNavyTimedBlock(
                'Expérience',
                doc.experiences.slice(0, 3).map((e) => ({
                  id: e.id,
                  title: e.role,
                  subtitle: e.company,
                  period: e.period,
                  desc: e.description,
                }))
              )}
            </React.Fragment>
          );
        case 'internships':
          return (
            <React.Fragment key={key}>
              {renderNavyTimedBlock(
                'Stages',
                doc.internships.slice(0, 3).map((e) => ({
                  id: e.id,
                  title: e.role,
                  subtitle: e.company,
                  period: e.period,
                  desc: e.description,
                }))
              )}
            </React.Fragment>
          );
        case 'projects':
          return (
            <React.Fragment key={key}>
              {renderNavyTimedBlock(
                'Projets',
                doc.projects.slice(0, 3).map((p) => ({
                  id: p.id,
                  title: p.title,
                  subtitle: p.role || 'Projet clé',
                  period: p.period,
                  desc: p.description,
                }))
              )}
            </React.Fragment>
          );
        case 'volunteering':
          return (
            <React.Fragment key={key}>
              {renderNavyTimedBlock(
                'Bénévolat',
                doc.volunteering.slice(0, 3).map((v) => ({
                  id: v.id,
                  title: v.role,
                  subtitle: v.company,
                  period: v.period,
                  desc: v.description,
                }))
              )}
            </React.Fragment>
          );
        case 'education':
          return (
            <section key={key}>
              {renderNavyPill('Formation')}
              <div className="space-y-1.5 pr-5">
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[9px] font-extrabold text-[#111827]">
                        {edu.school}
                      </span>
                      <span className="text-[7.5px] font-bold font-mono tabular-nums text-[#1F2937] shrink-0">
                        {edu.year}
                      </span>
                    </div>
                    <div className="text-[8px] text-[#374151]">{edu.degree}</div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'achievements':
          return (
            <section key={key}>
              {renderNavyPill('Réalisations')}
              <ul className="space-y-1 pr-5 text-[7.5px] text-[#374151]">
                {cleanAchievements.slice(0, 4).map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'publications':
          return (
            <section key={key}>
              {renderNavyPill('Publications')}
              <ul className="space-y-1 pr-5 text-[7.5px] text-[#374151]">
                {cleanPublications.slice(0, 4).map((p, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'references':
          return (
            <section key={key}>
              {renderNavyPill('Références')}
              <div className="grid grid-cols-2 gap-3 pr-5">
                {refs.map((r, i) => (
                  <div key={i} className="leading-snug">
                    <div className="text-[8.5px] font-extrabold text-[#111827] truncate">
                      {r.name}
                    </div>
                    {r.detail && (
                      <div className="text-[7.5px] text-[#374151] truncate">{r.detail}</div>
                    )}
                    {r.meta && (
                      <div className="text-[7px] text-[#4B5563] mt-0.5 truncate">
                        {r.meta}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    const showLanguagesRing = asideOrder.includes('languages');

    return (
      <div
        className={`print-only-sheet bg-white text-[#1F2937] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] flex flex-col ${className}`}
        style={{ fontFamily }}
      >
        {/* Top Asymmetric Split */}
        <div className="grid grid-cols-12 items-start px-5 pt-0 pb-2 shrink-0">
          <div className="col-span-7 pt-6 pr-2">
            <h1
              className="text-[22px] font-normal uppercase tracking-[0.04em] leading-none"
              style={{ color: accent }}
            >
              {firstName}
            </h1>
            {lastName && (
              <div
                className="text-[24px] font-extrabold uppercase tracking-tight leading-none mt-1"
                style={{ color: accent }}
              >
                {lastName}
              </div>
            )}
            <p className="text-[11px] font-semibold text-[#111827] mt-1.5">
              {doc.personal.title}
            </p>
          </div>

          <div className="col-span-5 flex justify-end">
            <div
              className="w-36 h-40 rounded-b-full flex items-end justify-center pb-3 pt-4 px-3"
              style={{ backgroundColor: accent }}
            >
              <div className="w-28 h-32 rounded-full overflow-hidden border-[3px] border-white bg-white/10">
                {renderAvatarImage('w-full h-full text-2xl', '#243E63', '#FFFFFF')}
              </div>
            </div>
          </div>
        </div>

        {/* Lower Two-Column Layout */}
        <div className="flex-1 flex gap-4 px-5 min-h-0">
          <aside
            className="w-[38%] shrink-0 text-white rounded-t-[110px] pt-10 pb-5 px-4 flex flex-col justify-between"
            style={{ backgroundColor: accent }}
          >
            <div className={isDense ? 'space-y-3' : 'space-y-4'}>
              {asideOrder.includes('profile') && renderNavyAsideSection('profile')}

              {contactRows.length > 0 && (
                <section>
                  <h3 className="text-[10.5px] font-extrabold tracking-tight text-white mb-1.5">
                    Contact
                  </h3>
                  <div className="space-y-1.5">
                    {contactRows.map((row, idx) => {
                      const Icon = row.Icon;
                      return (
                        <div key={idx} className="flex items-center gap-2 text-[7.5px]">
                          <span
                            className="w-3.5 h-3.5 rounded-[3px] bg-white flex items-center justify-center shrink-0"
                            style={{ color: accent }}
                          >
                            <Icon size={8.5} strokeWidth={2.5} />
                          </span>
                          <span className="truncate text-white/95">{row.val}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {asideOrder
                .filter((k) => k !== 'profile' && k !== 'languages')
                .map(renderNavyAsideSection)}
            </div>

            {showLanguagesRing && (
              <section className="pt-2">
                <h3 className="text-[10.5px] font-extrabold tracking-tight text-white mb-2">
                  Langues
                </h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {doc.languages.slice(0, 3).map((lang, idx) => (
                    <CircularRing
                      key={lang.id}
                      percent={parseLanguagePercent(lang.level, idx)}
                      label={lang.name}
                      strokeColor="#FFFFFF"
                      trackColor="rgba(255,255,255,0.22)"
                      textColor="#FFFFFF"
                      labelColor="#FFFFFF"
                      labelTop
                    />
                  ))}
                </div>
              </section>
            )}
          </aside>

          <div
            className={`flex-1 min-w-0 pb-5 pt-2 -mr-5 flex flex-col justify-start ${
              isDense ? 'space-y-2.5' : 'space-y-3.5'
            }`}
          >
            {mainOrder.map(renderNavyMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 3 : JON GEOMETRIC (Ondes & Facettes #162447)
     ============================================================================ */
  if (template.layout === 'jon-waves') {
    const contactRows = [
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.location, Icon: MapPin },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'education',
      'skills',
      'languages',
      'certifications',
      'interests',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
      'references',
    ]);

    const renderJonAsideSection = (key: CVSectionKey) => {
      switch (key) {
        case 'education':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/60">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Formation
              </h3>
              <div className="space-y-2">
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id} className="leading-snug">
                    <div className="text-[8.5px] font-bold text-[#0F172A]">
                      {edu.degree}
                    </div>
                    <div className="text-[8px] text-[#334155]">{edu.school}</div>
                    <div className="text-[7.5px] font-mono text-[#475569] tabular-nums">
                      {edu.year}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'skills':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/60">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Compétences
              </h3>
              <ul className="space-y-1 text-[8px] text-[#1E293B]">
                {doc.skills.slice(0, 6).map((sk) => (
                  <li key={sk.id} className="truncate">
                    {sk.name}
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'languages':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/60">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Langues
              </h3>
              <ul className="space-y-1 text-[8px] text-[#1E293B]">
                {doc.languages.slice(0, 4).map((l) => (
                  <li key={l.id} className="flex justify-between gap-2">
                    <span>{l.name}</span>
                    <span className="text-[#64748B] text-[7.5px]">{l.level}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'certifications':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/60">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Certifications
              </h3>
              <div className="space-y-1.5 text-[8px]">
                {doc.certifications.slice(0, 3).map((c) => (
                  <div key={c.id} className="leading-snug">
                    <div className="font-bold text-[#0F172A]">{c.title}</div>
                    <div className="text-[#475569]">
                      {c.issuer}
                      {c.year ? ` · ${c.year}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'interests':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/60">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Intérêts
              </h3>
              <p className="text-[8px] text-[#334155]">
                {cleanInterests.slice(0, 5).join(' · ')}
              </p>
            </section>
          );
        default:
          return null;
      }
    };

    const renderJonTimedBlock = (
      title: string,
      entries: { id: string; title: string; subtitle?: string; period?: string; desc?: string }[]
    ) => (
      <section className="pt-2 border-t border-[#94A3B8]/70">
        <h3
          className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
          style={{ color: accent }}
        >
          {title}
        </h3>
        <div className={isDense ? 'space-y-2' : 'space-y-2.5'}>
          {entries.map((entry) => {
            const bullets = entry.desc ? splitDescriptionBullets(entry.desc) : [];
            return (
              <div key={entry.id}>
                <div className="text-[9px] font-bold text-[#0F172A]">{entry.title}</div>
                {entry.subtitle && (
                  <div className="text-[8px] font-medium text-[#334155]">
                    {entry.subtitle}
                  </div>
                )}
                {entry.period && (
                  <div className="text-[7.5px] font-mono text-[#475569] tabular-nums mb-0.5">
                    {entry.period}
                  </div>
                )}
                {bullets.length > 0 && (
                  <ul className="space-y-0.5 text-[7.5px] text-[#475569]">
                    {bullets.slice(0, 2).map((b, bi) => (
                      <li key={bi} className="flex items-start gap-1.5">
                        <span>•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );

    const renderJonMainSection = (key: CVSectionKey) => {
      switch (key) {
        case 'profile':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/70">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Profil
              </h3>
              <p className="text-[8px] leading-relaxed text-[#334155]">
                {doc.personal.summary}
              </p>
            </section>
          );
        case 'experiences':
          return (
            <React.Fragment key={key}>
              {renderJonTimedBlock(
                'Expérience professionnelle',
                doc.experiences.slice(0, 3).map((e) => ({
                  id: e.id,
                  title: e.company,
                  subtitle: e.role,
                  period: e.period,
                  desc: e.description,
                }))
              )}
            </React.Fragment>
          );
        case 'internships':
          return (
            <React.Fragment key={key}>
              {renderJonTimedBlock(
                'Stages',
                doc.internships.slice(0, 3).map((e) => ({
                  id: e.id,
                  title: e.company,
                  subtitle: e.role,
                  period: e.period,
                  desc: e.description,
                }))
              )}
            </React.Fragment>
          );
        case 'projects':
          return (
            <React.Fragment key={key}>
              {renderJonTimedBlock(
                'Projets',
                doc.projects.slice(0, 3).map((p) => ({
                  id: p.id,
                  title: p.title,
                  subtitle: p.role,
                  period: p.period,
                  desc: p.description,
                }))
              )}
            </React.Fragment>
          );
        case 'volunteering':
          return (
            <React.Fragment key={key}>
              {renderJonTimedBlock(
                'Bénévolat',
                doc.volunteering.slice(0, 3).map((v) => ({
                  id: v.id,
                  title: v.company,
                  subtitle: v.role,
                  period: v.period,
                  desc: v.description,
                }))
              )}
            </React.Fragment>
          );
        case 'achievements':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/70">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Réalisations
              </h3>
              <ul className="space-y-0.5 text-[8px] text-[#334155]">
                {cleanAchievements.slice(0, 4).map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'publications':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/70">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Publications
              </h3>
              <ul className="space-y-0.5 text-[8px] text-[#334155]">
                {cleanPublications.slice(0, 4).map((p, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'references':
          return (
            <section key={key} className="pt-2 border-t border-[#94A3B8]/70">
              <h3
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                Références
              </h3>
              <div className="space-y-1.5">
                {refs.slice(0, 2).map((r, i) => (
                  <div key={i} className="leading-snug text-[8px]">
                    <div className="font-bold text-[#0F172A]">{r.name}</div>
                    {r.detail && <div className="text-[#334155]">{r.detail}</div>}
                    {r.meta && (
                      <div className="text-[7.5px] text-[#475569] mt-0.5">{r.meta}</div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet relative bg-[#F5F7FA] text-[#1E293B] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] flex flex-col justify-between ${className}`}
        style={{ fontFamily }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="h-2.5 w-full flex">
            <div className="w-[46%] bg-[#B0B7C3]" />
            <div className="flex-1" style={{ backgroundColor: accent }} />
          </div>
          <svg
            viewBox="0 0 420 600"
            className="absolute inset-0 w-full h-full opacity-35"
            fill="none"
          >
            <path
              d="M250 15 L360 80 L420 20 M310 15 L390 120 L420 95"
              stroke="#94A3B8"
              strokeWidth="0.9"
            />
            <path
              d="M0 155 Q 140 190 280 120 T 420 140 M0 175 Q 150 215 290 140 T 420 165 M0 195 Q 160 235 300 160 T 420 190"
              stroke="#CBD5E1"
              strokeWidth="0.8"
            />
            <path
              d="M0 440 Q 130 500 280 460 T 420 490 M0 460 Q 130 520 280 480 T 420 510"
              stroke="#CBD5E1"
              strokeWidth="0.8"
            />
          </svg>
        </div>

        <div className="relative z-10 flex-1 px-6 pt-6 pb-6 grid grid-cols-12 gap-5 min-h-0">
          <div className="col-span-5 flex flex-col justify-start">
            <div className={isDense ? 'space-y-3' : 'space-y-4'}>
              <div className="flex justify-center pt-1">
                <div
                  className="w-28 h-28 rounded-full p-2.5 shadow-sm"
                  style={{ backgroundColor: accent }}
                >
                  {renderAvatarImage(
                    'w-full h-full rounded-full text-2xl',
                    '#E2E8F0',
                    accent
                  )}
                </div>
              </div>

              {contactRows.length > 0 && (
                <section className="pt-1">
                  <h3
                    className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                    style={{ color: accent }}
                  >
                    Contact
                  </h3>
                  <div className="space-y-1.5">
                    {contactRows.map((row, idx) => {
                      const Icon = row.Icon;
                      return (
                        <div key={idx} className="flex items-center gap-2 text-[8px]">
                          <span
                            className="w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0"
                            style={{ backgroundColor: accent }}
                          >
                            <Icon size={8.5} />
                          </span>
                          <span className="truncate text-[#1E293B]">{row.val}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {asideOrder.map(renderJonAsideSection)}
            </div>
          </div>

          <div className="col-span-7 flex flex-col justify-start pt-4">
            <div className={isDense ? 'space-y-2.5' : 'space-y-3.5'}>
              <header
                className="pl-3.5 py-1 border-l-2"
                style={{ borderColor: accent }}
              >
                <h1
                  className="text-[21px] font-extrabold uppercase tracking-tight leading-none"
                  style={{ color: accent }}
                >
                  {doc.personal.fullName || 'Nom Prénom'}
                </h1>
                <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#334155] mt-1">
                  {doc.personal.title}
                </p>
              </header>

              {mainOrder.map(renderJonMainSection)}
            </div>
          </div>
        </div>

        <svg
          aria-hidden="true"
          viewBox="0 0 420 26"
          preserveAspectRatio="none"
          className="w-full h-5 shrink-0 relative z-10"
        >
          <path
            d="M0 6 Q 110 24 230 14 T 420 8 L 420 26 L 0 26 Z"
            fill={accent}
          />
        </svg>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 4 : HANIF AMBER (Charbon #3E3F42 & Ambre #FBB03B)
     ============================================================================ */
  if (template.layout === 'hanif-amber') {
    const contactRows = [
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.location, Icon: MapPin },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'certifications',
      'education',
      'languages',
      'interests',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
      'skills',
    ]);

    const renderHanifHeader = (
      title: string,
      Icon: React.ComponentType<{ size?: number }>,
      darkSide = false
    ) => (
      <div className="flex items-center mb-2">
        <span
          className="relative z-10 w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0 shadow-xs"
          style={{ backgroundColor: accent }}
        >
          <Icon size={10} />
        </span>
        <span
          className={`-ml-2.5 pl-4 pr-3.5 py-0.5 rounded-r-full border text-[9px] font-extrabold uppercase tracking-wide ${
            darkSide ? 'text-white' : 'text-[#27272A]'
          }`}
          style={{ borderColor: accent }}
        >
          {title}
        </span>
      </div>
    );

    const renderHanifAsideSection = (key: CVSectionKey) => {
      switch (key) {
        case 'certifications':
          return (
            <section key={key} className="py-3 border-b border-dashed border-white/30">
              {renderHanifHeader('Certifications', Award, true)}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1.5"
                style={{ borderColor: accent }}
              >
                {doc.certifications.slice(0, 3).map((cert) => (
                  <div key={cert.id} className="relative">
                    <span
                      className="absolute -left-[18px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    <div className="text-[8px] font-bold uppercase text-white leading-snug">
                      {cert.title}
                    </div>
                    <div className="text-[7px] text-white/75">
                      {cert.issuer}
                      {cert.year ? ` · ${cert.year}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'education':
          return (
            <section key={key} className="py-3 border-b border-dashed border-white/30">
              {renderHanifHeader('Formation', GraduationCap, true)}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-2"
                style={{ borderColor: accent }}
              >
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id} className="relative">
                    <span
                      className="absolute -left-[18px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    <div className="text-[8px] font-bold uppercase text-white">
                      {edu.school}
                    </div>
                    <div className="text-[7.5px] text-white/85">{edu.degree}</div>
                    <div
                      className="text-[7.5px] font-semibold font-mono tabular-nums"
                      style={{ color: accent }}
                    >
                      {edu.year}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'languages':
          return (
            <section key={key} className="py-3 border-b border-dashed border-white/30">
              {renderHanifHeader('Langues', Globe, true)}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1"
                style={{ borderColor: accent }}
              >
                {doc.languages.slice(0, 4).map((l) => (
                  <div key={l.id} className="relative flex justify-between gap-2 text-[7.5px]">
                    <span
                      className="absolute -left-[18px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    <span className="font-bold text-white">{l.name}</span>
                    <span className="text-white/75">{l.level}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'interests':
          return (
            <section key={key} className="py-3 border-b border-dashed border-white/30">
              {renderHanifHeader('Intérêts', Heart, true)}
              <div
                className="ml-2.5 pl-3.5 border-l flex flex-wrap gap-1"
                style={{ borderColor: accent }}
              >
                {cleanInterests.slice(0, 5).map((item, idx) => (
                  <span
                    key={idx}
                    className="text-[7px] px-1.5 py-0.5 rounded bg-white/10 text-white/90"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </section>
          );
        case 'references':
          return (
            <section key={key} className="pt-3">
              {renderHanifHeader('Références', Users, true)}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1.5"
                style={{ borderColor: accent }}
              >
                {refs.map((r, i) => (
                  <div key={i} className="relative leading-snug">
                    <span
                      className="absolute -left-[18px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    <div className="text-[8px] font-bold text-white">{r.name}</div>
                    {r.detail && (
                      <div className="text-[7px] text-white/80">{r.detail}</div>
                    )}
                    {r.meta && (
                      <div className="text-[6.5px] text-white/65">{r.meta}</div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    const renderHanifTimeline = (
      title: string,
      Icon: React.ComponentType<{ size?: number }>,
      items: { id: string; org: string; period?: string; role?: string; desc?: string }[]
    ) => (
      <section className={isDense ? 'mb-3' : 'mb-4'}>
        {renderHanifHeader(title, Icon, false)}
        <div
          className="ml-2.5 pl-3.5 border-l space-y-2.5"
          style={{ borderColor: accent }}
        >
          {items.map((item) => (
            <div key={item.id} className="relative">
              <span
                className="absolute -left-[18px] top-1 w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: accent }}
              />
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[8.5px] font-extrabold uppercase text-[#111827]">
                  {item.org}
                </span>
                {item.period && (
                  <span
                    className="text-[7.5px] font-bold font-mono tabular-nums shrink-0"
                    style={{ color: accent }}
                  >
                    {item.period}
                  </span>
                )}
              </div>
              {item.role && (
                <div className="text-[7.5px] font-semibold uppercase text-[#52525B]">
                  {item.role}
                </div>
              )}
              {item.desc && (
                <p className="text-[7.5px] leading-relaxed text-[#6B7280] mt-0.5">
                  {item.desc}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    );

    const renderHanifMainSection = (key: CVSectionKey) => {
      switch (key) {
        case 'profile':
          return (
            <section key={key} className={isDense ? 'mb-3' : 'mb-4'}>
              {renderHanifHeader('À propos', User, false)}
              <div
                className="ml-2.5 pl-3.5 border-l"
                style={{ borderColor: accent }}
              >
                <p className="text-[8px] leading-relaxed text-[#4B5563]">
                  {doc.personal.summary}
                </p>
              </div>
            </section>
          );
        case 'experiences':
          return (
            <React.Fragment key={key}>
              {renderHanifTimeline(
                'Expérience professionnelle',
                Briefcase,
                doc.experiences.slice(0, 3).map((e) => ({
                  id: e.id,
                  org: e.company,
                  period: e.period,
                  role: e.role,
                  desc: e.description,
                }))
              )}
            </React.Fragment>
          );
        case 'internships':
          return (
            <React.Fragment key={key}>
              {renderHanifTimeline(
                'Stages',
                Layers,
                doc.internships.slice(0, 3).map((e) => ({
                  id: e.id,
                  org: e.company,
                  period: e.period,
                  role: e.role,
                  desc: e.description,
                }))
              )}
            </React.Fragment>
          );
        case 'projects':
          return (
            <React.Fragment key={key}>
              {renderHanifTimeline(
                'Projets',
                Sparkles,
                doc.projects.slice(0, 3).map((p) => ({
                  id: p.id,
                  org: p.title,
                  period: p.period,
                  role: p.role,
                  desc: p.description,
                }))
              )}
            </React.Fragment>
          );
        case 'volunteering':
          return (
            <React.Fragment key={key}>
              {renderHanifTimeline(
                'Bénévolat',
                Heart,
                doc.volunteering.slice(0, 3).map((v) => ({
                  id: v.id,
                  org: v.company,
                  period: v.period,
                  role: v.role,
                  desc: v.description,
                }))
              )}
            </React.Fragment>
          );
        case 'achievements':
          return (
            <section key={key} className={isDense ? 'mb-3' : 'mb-4'}>
              {renderHanifHeader('Réalisations', Trophy, false)}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1"
                style={{ borderColor: accent }}
              >
                {cleanAchievements.slice(0, 4).map((a, i) => (
                  <div key={i} className="relative text-[7.5px] text-[#374151]">
                    <span
                      className="absolute -left-[18px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    {a}
                  </div>
                ))}
              </div>
            </section>
          );
        case 'publications':
          return (
            <section key={key} className={isDense ? 'mb-3' : 'mb-4'}>
              {renderHanifHeader('Publications', BookOpen, false)}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1"
                style={{ borderColor: accent }}
              >
                {cleanPublications.slice(0, 4).map((p, i) => (
                  <div key={i} className="relative text-[7.5px] text-[#374151]">
                    <span
                      className="absolute -left-[18px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    {p}
                  </div>
                ))}
              </div>
            </section>
          );
        case 'skills':
          return (
            <section key={key} className="mb-2">
              {renderHanifHeader('Compétences', PieChart, false)}
              <div
                className="ml-2.5 pl-3.5 border-l grid grid-cols-2 gap-x-4 gap-y-2"
                style={{ borderColor: accent }}
              >
                {doc.skills.slice(0, 8).map((sk) => {
                  const pct = Math.min(100, Math.max(30, sk.level * 20));
                  return (
                    <div key={sk.id} className="flex items-center gap-2">
                      <span className="text-[7.5px] font-semibold uppercase text-[#27272A] truncate flex-1">
                        {sk.name}
                      </span>
                      <div className="w-16 h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden shrink-0">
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
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet bg-white text-[#27272A] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] flex ${className}`}
        style={{ fontFamily }}
      >
        <aside className="w-[38%] shrink-0 bg-[#3E3F42] text-white px-4 pb-5 flex flex-col justify-start">
          <div className="flex justify-center mb-3">
            <div
              className="w-26 pt-5 pb-2.5 px-2.5 rounded-b-full flex justify-center"
              style={{ backgroundColor: accent }}
            >
              <div className="w-21 h-21 rounded-full overflow-hidden border-[3px] border-white bg-[#2C2D30]">
                {renderAvatarImage('w-full h-full text-xl', '#2C2D30', '#FFFFFF')}
              </div>
            </div>
          </div>

          {contactRows.length > 0 && (
            <section className="pb-3 border-b border-dashed border-white/30">
              {renderHanifHeader('Contact', User, true)}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1.5"
                style={{ borderColor: accent }}
              >
                {contactRows.map((row, idx) => {
                  const Icon = row.Icon;
                  return (
                    <div key={idx} className="relative flex items-center gap-2">
                      <span
                        className="absolute -left-[18px] w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: accent }}
                      />
                      <span className="w-3.5 h-3.5 rounded-full bg-white text-[#3E3F42] flex items-center justify-center shrink-0">
                        <Icon size={8} />
                      </span>
                      <span className="text-[7.5px] text-white/90 break-all">
                        {row.val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {asideOrder.map(renderHanifAsideSection)}
        </aside>

        <div className="flex-1 min-w-0 bg-white flex flex-col relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-2.5"
            style={{ backgroundColor: accent }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-2.5"
            style={{ backgroundColor: accent }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 inset-x-0 h-2.5"
            style={{ backgroundColor: accent }}
          />

          <div className="pr-5 pl-4 pt-6 pb-5 flex-1 flex flex-col justify-start">
            <header className="bg-[#F2F2F2] px-4 py-4 mb-4 text-center">
              <h1 className="text-[18px] font-extrabold uppercase tracking-wide text-[#111827] leading-tight">
                {doc.personal.fullName || 'Nom Prénom'}
              </h1>
              <p className="text-[8.5px] uppercase tracking-[0.18em] text-[#52525B] mt-1">
                {doc.personal.title}
              </p>
            </header>

            {mainOrder.map(renderHanifMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 5 : CRIMSON TABS (Bleu Nuit #0F2744 & Framboise #E61E50)
     ============================================================================ */
  if (template.layout === 'crimson-tabs') {
    const contactRows = [
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.location, Icon: MapPin },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
    ].filter((c) => Boolean(c.val?.trim()));

    const hobbyIcons = [Palette, Camera, BookOpen, Heart];

    const asideOrder = filterOrderedKeys(activeSections, [
      'profile',
      'languages',
      'interests',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'education',
      'experiences',
      'internships',
      'projects',
      'skills',
      'certifications',
      'volunteering',
      'achievements',
      'publications',
    ]);

    const SPINE_LABELS: Partial<Record<CVSectionKey, string>> = {
      education: 'FORMATION',
      experiences: 'EXPÉRIENCE',
      internships: 'STAGES',
      projects: 'PROJETS',
      skills: 'COMPÉTENCES',
      certifications: 'CERTIFICATS',
      volunteering: 'BÉNÉVOLAT',
      achievements: 'DISTINCTIONS',
      publications: 'PUBLICATIONS',
    };

    const renderCrimsonRibbon = (
      title: string,
      Icon: React.ComponentType<{ size?: number }>
    ) => (
      <div className="flex items-stretch h-6 my-2">
        <div
          className="w-9 flex items-center justify-center text-white shrink-0"
          style={{
            backgroundColor: accent,
            clipPath: 'polygon(0 0, 82% 0, 100% 100%, 0 100%)',
          }}
        >
          <Icon size={11} />
        </div>
        <div className="flex-1 bg-[#081A30] flex items-center justify-center pr-3">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-white">
            {title}
          </span>
        </div>
      </div>
    );

    const renderCrimsonAsideSection = (key: CVSectionKey) => {
      switch (key) {
        case 'profile':
          return (
            <section key={key} className="mb-2.5">
              {renderCrimsonRibbon('Profil', User)}
              <p className="px-4 pt-1 text-[7.5px] leading-relaxed text-white/85">
                {doc.personal.summary}
              </p>
            </section>
          );
        case 'languages':
          return (
            <section key={key} className="mb-2.5">
              {renderCrimsonRibbon('Langues', Globe)}
              <div className="px-4 pt-1.5 grid grid-cols-3 gap-1.5">
                {doc.languages.slice(0, 3).map((lang, idx) => (
                  <CircularRing
                    key={lang.id}
                    percent={parseLanguagePercent(lang.level, idx)}
                    label={lang.name}
                    strokeColor={accent}
                    trackColor="#FFFFFF"
                    textColor="#FFFFFF"
                    labelColor="#E2E8F0"
                    labelTop={false}
                  />
                ))}
              </div>
            </section>
          );
        case 'interests':
          return (
            <section key={key} className="mb-2.5">
              {renderCrimsonRibbon('Loisirs', Heart)}
              <div className="px-4 pt-1.5 grid grid-cols-4 gap-1 text-center">
                {cleanInterests.slice(0, 4).map((item, idx) => {
                  const Icon = hobbyIcons[idx % hobbyIcons.length];
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1">
                      <Icon size={14} />
                      <span className="text-[6.5px] text-white/80 truncate w-full">
                        {item}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        case 'references':
          return (
            <section key={key} className="mb-2">
              {renderCrimsonRibbon('Références', Users)}
              <div className="px-4 pt-1 space-y-1.5">
                {refs.slice(0, 2).map((r, i) => (
                  <div key={i} className="leading-snug text-[7.5px]">
                    <div className="font-bold text-white">{r.name}</div>
                    {r.detail && <div className="text-white/75">{r.detail}</div>}
                    {r.meta && <div className="text-white/60 text-[6.5px]">{r.meta}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    const renderCrimsonMainSection = (key: CVSectionKey) => {
      switch (key) {
        case 'education':
          return (
            <section
              key={key}
              className="relative pl-3 border-l space-y-1.5"
              style={{ borderColor: accent }}
            >
              <GraduationCap
                size={24}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {doc.education.slice(0, 3).map((edu) => (
                <div key={edu.id} className="relative pr-6">
                  <span
                    className="absolute -left-[16.5px] top-0.5 w-2 h-2 rounded-full border-2 bg-white"
                    style={{ borderColor: accent }}
                  />
                  <div
                    className="text-[8px] font-extrabold uppercase leading-tight"
                    style={{ color: accent }}
                  >
                    {edu.degree}
                  </div>
                  <div className="text-[7.5px] font-semibold text-[#0F2744]">
                    {edu.school} · {edu.year}
                  </div>
                </div>
              ))}
            </section>
          );
        case 'experiences':
        case 'internships':
        case 'volunteering': {
          const list =
            key === 'experiences'
              ? doc.experiences
              : key === 'internships'
                ? doc.internships
                : doc.volunteering;
          const WatermarkIcon =
            key === 'experiences' ? Briefcase : key === 'internships' ? Layers : Heart;
          return (
            <section
              key={key}
              className="relative pl-3 border-l space-y-1.5"
              style={{ borderColor: accent }}
            >
              <WatermarkIcon
                size={22}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {list.slice(0, 3).map((exp) => (
                <div key={exp.id} className="relative pr-6">
                  <span
                    className="absolute -left-[16.5px] top-0.5 w-2 h-2 rounded-full border-2 bg-white"
                    style={{ borderColor: accent }}
                  />
                  <div
                    className="text-[8px] font-extrabold uppercase leading-tight"
                    style={{ color: accent }}
                  >
                    {exp.role}
                  </div>
                  <div className="text-[7.5px] font-semibold text-[#0F2744]">
                    {exp.company} · {exp.period}
                  </div>
                  {exp.description && (
                    <p className="text-[7px] text-[#64748B] line-clamp-2 leading-snug mt-0.5">
                      {exp.description}
                    </p>
                  )}
                </div>
              ))}
            </section>
          );
        }
        case 'projects':
          return (
            <section
              key={key}
              className="relative pl-3 border-l space-y-1.5"
              style={{ borderColor: accent }}
            >
              <Sparkles
                size={22}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {doc.projects.slice(0, 3).map((p) => (
                <div key={p.id} className="relative pr-6">
                  <span
                    className="absolute -left-[16.5px] top-0.5 w-2 h-2 rounded-full border-2 bg-white"
                    style={{ borderColor: accent }}
                  />
                  <div
                    className="text-[8px] font-extrabold uppercase leading-tight"
                    style={{ color: accent }}
                  >
                    {p.title}
                  </div>
                  {(p.role || p.period) && (
                    <div className="text-[7.5px] font-semibold text-[#0F2744]">
                      {[p.role, p.period].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {p.description && (
                    <p className="text-[7px] text-[#64748B] line-clamp-2 leading-snug mt-0.5">
                      {p.description}
                    </p>
                  )}
                </div>
              ))}
            </section>
          );
        case 'skills':
          return (
            <section key={key} className="space-y-1.5">
              {doc.skills.slice(0, 5).map((sk) => {
                const pct = Math.min(100, Math.max(30, sk.level * 20));
                return (
                  <div key={sk.id} className="space-y-0.5">
                    <div className="flex items-center justify-center gap-2 text-[7.5px] font-semibold text-[#0F2744]">
                      <span className="w-5 h-px bg-[#64748B]" />
                      <span className="truncate">{sk.name}</span>
                      <span className="w-5 h-px bg-[#64748B]" />
                    </div>
                    <div className="w-full h-2 border border-[#0F2744] p-[1.5px] flex items-center gap-0.5 bg-white">
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.max(15, pct - 10)}%`,
                          backgroundColor: accent,
                        }}
                      />
                      <div
                        className="h-full w-1.5"
                        style={{ backgroundColor: accent }}
                      />
                    </div>
                  </div>
                );
              })}
            </section>
          );
        case 'certifications':
          return (
            <section
              key={key}
              className="relative pl-3 border-l space-y-1.5"
              style={{ borderColor: accent }}
            >
              <Award
                size={22}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {doc.certifications.slice(0, 3).map((cert) => (
                <div key={cert.id} className="relative pr-6">
                  <span
                    className="absolute -left-[16.5px] top-0.5 w-2 h-2 rounded-full border-2 bg-white"
                    style={{ borderColor: accent }}
                  />
                  <div
                    className="text-[8px] font-extrabold uppercase"
                    style={{ color: accent }}
                  >
                    {cert.title}
                  </div>
                  <div className="text-[7px] text-[#475569]">
                    {cert.issuer}
                    {cert.year ? ` · ${cert.year}` : ''}
                  </div>
                </div>
              ))}
            </section>
          );
        case 'achievements':
          return (
            <section
              key={key}
              className="relative pl-3 border-l space-y-1"
              style={{ borderColor: accent }}
            >
              <Trophy
                size={20}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {cleanAchievements.slice(0, 3).map((ach, idx) => (
                <div key={idx} className="relative flex items-center gap-2 pr-6">
                  <span
                    className="absolute -left-[16.5px] top-1 w-2 h-2 rounded-full border-2 bg-white"
                    style={{ borderColor: accent }}
                  />
                  <span className="text-[7.5px] font-bold text-[#0F2744] leading-snug">
                    {ach}
                  </span>
                </div>
              ))}
            </section>
          );
        case 'publications':
          return (
            <section
              key={key}
              className="relative pl-3 border-l space-y-1"
              style={{ borderColor: accent }}
            >
              <FileText
                size={20}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {cleanPublications.slice(0, 3).map((pub, idx) => (
                <div key={idx} className="relative flex items-center gap-2 pr-6">
                  <span
                    className="absolute -left-[16.5px] top-1 w-2 h-2 rounded-full border-2 bg-white"
                    style={{ borderColor: accent }}
                  />
                  <span className="text-[7.5px] font-medium text-[#0F2744] leading-snug">
                    {pub}
                  </span>
                </div>
              ))}
            </section>
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet bg-white text-[#1E293B] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] flex ${className}`}
        style={{ fontFamily }}
      >
        <aside className="w-[36%] shrink-0 bg-[#0F2744] text-white py-5 flex flex-col justify-start">
          <div className="flex flex-col items-center px-4 pb-3">
            <div
              className="w-24 h-24 rounded-full rounded-br-none rotate-45 p-1.5 flex items-center justify-center shadow-md mb-3"
              style={{ backgroundColor: accent }}
            >
              <div className="w-full h-full rounded-full overflow-hidden -rotate-45 bg-[#163459]">
                {renderAvatarImage('w-full h-full text-xl', '#163459', '#FFFFFF')}
              </div>
            </div>
            <h1 className="text-[14px] font-extrabold uppercase tracking-wide text-center text-white leading-tight">
              {doc.personal.fullName || 'Nom Prénom'}
            </h1>
            <p className="text-[8.5px] uppercase tracking-[0.14em] text-white/80 text-center mt-1">
              {doc.personal.title}
            </p>
          </div>

          {contactRows.length > 0 && (
            <section className="mb-2.5">
              {renderCrimsonRibbon('Contact', Phone)}
              <div className="px-4 pt-1 space-y-1.5">
                {contactRows.map((row, idx) => {
                  const Icon = row.Icon;
                  return (
                    <div key={idx} className="flex items-center gap-2 text-[7.5px]">
                      <span className="w-4 h-4 rounded-full bg-white text-[#0F2744] flex items-center justify-center shrink-0">
                        <Icon size={8.5} />
                      </span>
                      <span className="text-white/90 truncate">{row.val}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {asideOrder.map(renderCrimsonAsideSection)}
        </aside>

        {/* Center Vertical Hinge Spine dynamically matched to mainOrder */}
        <div className="w-6 shrink-0 bg-white flex flex-col py-2 gap-1.5">
          {mainOrder.map((key) => (
            <div
              key={key}
              className="flex-1 rounded-r-md flex items-center justify-center shadow-xs overflow-hidden"
              style={{ backgroundColor: accent }}
            >
              <span className="-rotate-90 whitespace-nowrap text-[7px] font-extrabold uppercase tracking-[0.1em] text-white">
                {SPINE_LABELS[key] || key.toUpperCase()}
              </span>
            </div>
          ))}
        </div>

        <div
          className={`flex-1 min-w-0 bg-white px-4 py-4 flex flex-col justify-between ${
            isDense ? 'gap-2.5' : 'gap-3.5'
          }`}
        >
          {mainOrder.map(renderCrimsonMainSection)}
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 7 : HELENE GRID (Cahier Quadrillé, Étiquettes Fluo & Post-it)
     ============================================================================ */
  if (template.layout === 'helene-grid') {
    const contactRows = [
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.website || doc.personal.linkedin || doc.personal.location, Icon: Globe },
    ].filter((c) => Boolean(c.val?.trim()));

    const leftOrder = filterOrderedKeys(activeSections, [
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'skills',
      'languages',
    ]);
    const rightOrder = filterOrderedKeys(activeSections, [
      'education',
      'certifications',
      'interests',
      'achievements',
      'publications',
      'references',
    ]);

    const renderHighlighterBadge = (title: string, tilt = '-2deg') => (
      <span
        className="inline-block px-3 py-0.5 text-[10px] font-bold italic tracking-tight text-[#111827] shadow-[0_1px_0_rgba(17,24,39,0.12)]"
        style={{ backgroundColor: accent, transform: `rotate(${tilt})` }}
      >
        {title}
      </span>
    );

    const renderHeleneLeftSection = (key: CVSectionKey) => {
      switch (key) {
        case 'experiences':
        case 'internships':
        case 'projects':
        case 'volunteering': {
          const headingMap: Record<string, string> = {
            experiences: 'Expérience',
            internships: 'Stages',
            projects: 'Projets',
            volunteering: 'Bénévolat',
          };
          const rows =
            key === 'experiences'
              ? doc.experiences.slice(0, 4).map((e) => ({
                  id: e.id,
                  period: e.period,
                  org: e.company,
                  role: e.role,
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.slice(0, 3).map((e) => ({
                    id: e.id,
                    period: e.period,
                    org: e.company,
                    role: e.role,
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.slice(0, 3).map((p) => ({
                      id: p.id,
                      period: p.period || 'Projet',
                      org: p.title,
                      role: p.role,
                      desc: p.description,
                    }))
                  : doc.volunteering.slice(0, 3).map((v) => ({
                      id: v.id,
                      period: v.period,
                      org: v.company,
                      role: v.role,
                      desc: v.description,
                    }));

          return (
            <section key={key} className="relative pb-2.5 border-b border-[#1E293B]/80 last:border-b-0">
              <div className="flex items-center justify-between mb-2">
                {renderHighlighterBadge(headingMap[key], '-2deg')}
                {key === 'experiences' && (
                  <svg viewBox="0 0 36 28" className="w-6 h-5 shrink-0 -mt-1" fill="none">
                    <path
                      d="M26 4C18 4 14 14 10 23M10 23L6 16M10 23L17 20"
                      stroke="#1E293B"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
              <div className={isDense ? 'space-y-1.5' : 'space-y-2'}>
                {rows.map((row) => (
                  <div key={row.id} className="grid grid-cols-12 gap-1.5 items-start">
                    <div className="col-span-4 text-[7px] font-medium font-mono tabular-nums text-[#334155] leading-tight pt-0.5">
                      {row.period || '—'}
                    </div>
                    <div className="col-span-8 min-w-0">
                      <div className="text-[8px] font-extrabold uppercase text-[#0F172A] leading-tight">
                        {row.org}
                      </div>
                      {row.role && (
                        <div className="text-[7.5px] italic text-[#334155] leading-snug">
                          {row.role}
                        </div>
                      )}
                      {row.desc && (
                        <p className="text-[7px] leading-relaxed text-[#475569] mt-0.5">
                          {row.desc}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'skills':
          return (
            <section key={key} className="pt-2">
              <div className="mb-2 flex justify-center">
                {renderHighlighterBadge('Compétences', '2deg')}
              </div>
              <div className="flex flex-wrap gap-1.5 justify-center">
                {doc.skills.slice(0, 8).map((sk, idx) => {
                  const isDark = idx % 2 === 0;
                  return (
                    <span
                      key={sk.id}
                      className={`px-2 py-0.5 rounded-full text-[7px] font-semibold leading-tight border border-[#1E293B] ${
                        isDark ? 'bg-[#1E293B] text-white' : 'bg-white text-[#1E293B]'
                      }`}
                    >
                      {sk.name}
                    </span>
                  );
                })}
              </div>
            </section>
          );
        case 'languages':
          return (
            <section key={key} className="pt-2">
              <div className="mb-1.5">{renderHighlighterBadge('Langues', '-1.5deg')}</div>
              <div className="flex flex-wrap gap-1">
                {doc.languages.slice(0, 4).map((l) => (
                  <span
                    key={l.id}
                    className="px-2 py-0.5 rounded-full border border-[#1E293B] bg-white text-[7px] font-semibold text-[#1E293B]"
                  >
                    {l.name} · {l.level}
                  </span>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    const renderHeleneRightSection = (key: CVSectionKey) => {
      switch (key) {
        case 'education':
          return (
            <section key={key} className="relative pb-2.5 border-b border-[#1E293B]/80">
              <div className="flex items-center justify-center mb-2">
                {renderHighlighterBadge('Formation', '1.5deg')}
              </div>
              <div className={isDense ? 'space-y-1.5' : 'space-y-2.5'}>
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[8.5px] font-extrabold text-[#0F172A]">
                        {edu.degree}
                      </span>
                      <span className="text-[7px] italic font-mono tabular-nums text-[#334155] shrink-0">
                        {edu.year}
                      </span>
                    </div>
                    <div className="text-[7.5px] italic text-[#334155]">{edu.school}</div>
                    {edu.details && (
                      <p className="text-[7px] leading-relaxed text-[#475569] mt-0.5">
                        {edu.details}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        case 'certifications':
          return (
            <section key={key} className="pb-2.5 border-b border-[#1E293B]/80">
              <div className="mb-1.5">{renderHighlighterBadge('Certifications', '-1deg')}</div>
              <div className="space-y-1 text-[7.5px]">
                {doc.certifications.slice(0, 3).map((c) => (
                  <div key={c.id} className="flex justify-between gap-2">
                    <span className="font-bold text-[#0F172A]">{c.title}</span>
                    <span className="text-[#475569] shrink-0">
                      {c.issuer}
                      {c.year ? ` · ${c.year}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'interests':
          return (
            <section key={key} className="pb-2.5 border-b border-[#1E293B]/80">
              <div className="mb-2 flex justify-center">
                {renderHighlighterBadge('Loisirs', '1.5deg')}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {cleanInterests.slice(0, 6).map((item, i) => {
                  const icons = [Palette, BookOpen, Camera, Sparkles, Globe, Heart];
                  const HobbyIcon = icons[i % icons.length];
                  return (
                    <div key={i} className="flex items-center gap-1.5 min-w-0">
                      <span className="w-5 h-5 rounded-md border border-[#1E293B] bg-white flex items-center justify-center shrink-0 text-[#1E293B]">
                        <HobbyIcon size={10} />
                      </span>
                      <span className="text-[7px] italic font-medium text-[#1E293B] leading-tight truncate">
                        {item}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        case 'achievements':
          return (
            <section key={key} className="pb-2 border-b border-[#1E293B]/80">
              <div className="mb-1.5">{renderHighlighterBadge('Réalisations', '-1.5deg')}</div>
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {cleanAchievements.slice(0, 3).map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'publications':
          return (
            <section key={key} className="pb-2 border-b border-[#1E293B]/80">
              <div className="mb-1.5">{renderHighlighterBadge('Publications', '1deg')}</div>
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {cleanPublications.slice(0, 3).map((p, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        case 'references':
          return (
            <section key={key} className="pb-2 border-b border-[#1E293B]/80">
              <div className="mb-1.5">{renderHighlighterBadge('Références', '-1deg')}</div>
              <div className="grid grid-cols-2 gap-2 text-[7.5px]">
                {refs.slice(0, 2).map((r, i) => (
                  <div key={i}>
                    <div className="font-bold text-[#0F172A]">{r.name}</div>
                    {r.detail && <div className="text-[#475569]">{r.detail}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet bg-white text-[#1E293B] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] p-3.5 flex flex-col ${className}`}
        style={{
          fontFamily,
          backgroundImage:
            'linear-gradient(to right, #E2E8F0 1px, transparent 1px), linear-gradient(to bottom, #E2E8F0 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        <div className="flex-1 border border-[#1E293B] rounded-[16px] bg-white/45 flex flex-col justify-between">
          {/* Top Header Grid */}
          <div className="grid grid-cols-12 border-b border-[#1E293B] shrink-0">
            <div className="col-span-5 relative flex items-end justify-center pt-2 px-3">
              <svg
                viewBox="0 0 180 160"
                className="w-32 h-32 absolute bottom-1 pointer-events-none"
                aria-hidden="true"
              >
                <path
                  d="M28 118C12 88 22 44 58 24C98 4 152 18 164 62C174 100 144 146 92 148C56 149 38 138 28 118Z"
                  fill={accent}
                  opacity="0.88"
                />
              </svg>
              <div className="relative z-10 w-28 h-32 rounded-t-[26px] rounded-b-md overflow-hidden shadow-xs">
                {renderAvatarImage('w-full h-full text-2xl', '#1E293B', '#FFFFFF')}
              </div>
            </div>

            <div className="col-span-7 p-3.5 flex flex-col justify-center">
              <div className="text-center pb-2.5">
                <h1 className="text-[19px] font-black italic tracking-tight text-[#0F172A] leading-tight">
                  {doc.personal.fullName || 'Helene'}
                </h1>
                <p className="text-[8px] font-medium text-[#334155] mt-0.5">
                  {doc.personal.title}
                  {doc.personal.location ? ` · ${doc.personal.location}` : ''}
                </p>
              </div>

              {activeSections.includes('profile') && (
                <div className="border-t border-[#1E293B]/70 pt-2.5 relative">
                  <div className="flex items-center justify-center mb-1.5">
                    {renderHighlighterBadge('Profil', '-2deg')}
                  </div>
                  <svg
                    viewBox="0 0 42 32"
                    className="w-7 h-6 absolute right-1 -top-1 pointer-events-none"
                    fill="none"
                  >
                    <path
                      d="M36 27C36 14 25 9 9 10M9 10L16 5M9 10L15 16"
                      stroke="#1E293B"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <p className="text-[7.5px] leading-relaxed text-[#334155] text-center">
                    {doc.personal.summary}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Main Notebook Body Split */}
          <div className="grid grid-cols-12 flex-1">
            <aside className="col-span-5 border-r border-[#1E293B] p-3 flex flex-col justify-between gap-2">
              {leftOrder.map(renderHeleneLeftSection)}
            </aside>

            <div className="col-span-7 flex flex-col justify-between">
              <div className="p-3.5 space-y-2.5 flex-1">
                {rightOrder.map(renderHeleneRightSection)}
              </div>

              {/* Sticky Note Contact Card at Bottom Right */}
              {contactRows.length > 0 && (
                <div className="p-3 pt-2 flex justify-center">
                  <div
                    className="relative w-full max-w-[240px] px-4 py-3 -rotate-1 shadow-sm"
                    style={{
                      backgroundColor: accent,
                      clipPath:
                        'polygon(0 0, 100% 0, 100% 94%, 92% 98%, 84% 93%, 76% 98%, 68% 94%, 60% 98%, 52% 93%, 44% 98%, 36% 94%, 28% 98%, 20% 93%, 12% 98%, 4% 94%, 0 97%)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 left-4 w-7 h-3 bg-[#E2E8F0]/75 -rotate-12"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 right-4 w-7 h-3 bg-[#E2E8F0]/75 rotate-12"
                    />
                    <div className="text-[12px] font-black italic text-[#0F172A] text-center mb-1.5">
                      Contact
                    </div>
                    <div className="space-y-1">
                      {contactRows.map((row, idx) => {
                        const Icon = row.Icon;
                        return (
                          <div key={idx} className="flex items-center gap-2 text-[7.5px] font-medium text-[#1E293B]">
                            <Icon size={9} className="shrink-0" />
                            <span className="truncate italic">{row.val}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 8 : COBALT STUDIO (Bleu Cobalt #1B49DF & Crème Vanille #FCFCE0)
     ============================================================================ */
  if (template.layout === 'cobalt-studio') {
    const asideOrder = filterOrderedKeys(activeSections, [
      'education',
      'certifications',
      'languages',
      'interests',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
      'skills',
      'references',
    ]);

    const titleWord = (doc.personal.title || 'Design').split(/[\s/·]+/)[0] || 'Design';

    const renderCobaltPill = (label: string) => (
      <div
        className="inline-flex items-center gap-1.5 px-4 py-0.5 rounded-full text-white text-[9px] font-extrabold tracking-tight mb-1.5"
        style={{ backgroundColor: accent }}
      >
        <span>{label}</span>
        <span className="text-[8px] opacity-85">↘</span>
      </div>
    );

    const renderCobaltAsideCard = (key: CVSectionKey) => {
      const labelMap: Record<string, string> = {
        education: 'Diplômes',
        certifications: 'Certifications',
        languages: 'Langues',
        interests: 'Intérêts',
      };
      return (
        <div key={key} className="relative pt-2.5">
          <div
            className="mx-auto w-fit px-3.5 py-0.5 rounded-full border border-white text-white text-[8.5px] font-bold relative z-10 -mb-2.5"
            style={{ backgroundColor: accent }}
          >
            {labelMap[key]} ↘
          </div>
          <div
            className="bg-[#FCFCE0] rounded-[16px] px-3 pt-4 pb-2.5 text-[7.5px] leading-snug space-y-1.5"
            style={{ color: accent }}
          >
            {key === 'education' &&
              doc.education.slice(0, 3).map((edu) => (
                <div key={edu.id}>
                  <div className="font-extrabold">
                    • {edu.degree} — {edu.year}
                  </div>
                  <div className="opacity-85 pl-2">{edu.school}</div>
                </div>
              ))}
            {key === 'certifications' &&
              doc.certifications.slice(0, 3).map((c) => (
                <div key={c.id}>
                  <div className="font-extrabold">• {c.title}</div>
                  <div className="opacity-85 pl-2">
                    {c.issuer}
                    {c.year ? ` · ${c.year}` : ''}
                  </div>
                </div>
              ))}
            {key === 'languages' &&
              doc.languages.slice(0, 4).map((l) => (
                <div key={l.id} className="flex justify-between gap-2 font-bold">
                  <span>• {l.name}</span>
                  <span className="opacity-80">{l.level}</span>
                </div>
              ))}
            {key === 'interests' && (
              <div className="flex flex-wrap gap-1">
                {cleanInterests.slice(0, 5).map((item, i) => (
                  <span key={i} className="font-semibold">
                    • {item}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    };

    const renderCobaltMainSection = (key: CVSectionKey) => {
      switch (key) {
        case 'profile':
          return (
            <section key={key}>
              {renderCobaltPill('À propos')}
              <p className="text-[7.5px] leading-relaxed text-[#1E293B]">
                {doc.personal.summary}
              </p>
            </section>
          );
        case 'experiences':
        case 'internships':
        case 'projects':
        case 'volunteering': {
          const headingMap: Record<string, string> = {
            experiences: 'Expériences',
            internships: 'Stages',
            projects: 'Projets',
            volunteering: 'Bénévolat',
          };
          const items =
            key === 'experiences'
              ? doc.experiences.slice(0, 3).map((e) => ({
                  id: e.id,
                  head: `${e.company}${e.period ? ` · ${e.period}` : ''}`,
                  role: e.role,
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.slice(0, 3).map((e) => ({
                    id: e.id,
                    head: `${e.company}${e.period ? ` · ${e.period}` : ''}`,
                    role: e.role,
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.slice(0, 3).map((p) => ({
                      id: p.id,
                      head: `${p.title}${p.period ? ` · ${p.period}` : ''}`,
                      role: p.role,
                      desc: p.description,
                    }))
                  : doc.volunteering.slice(0, 3).map((v) => ({
                      id: v.id,
                      head: `${v.company}${v.period ? ` · ${v.period}` : ''}`,
                      role: v.role,
                      desc: v.description,
                    }));
          return (
            <section key={key}>
              {renderCobaltPill(headingMap[key])}
              <div className={isDense ? 'space-y-1.5' : 'space-y-2'}>
                {items.map((item) => (
                  <div key={item.id}>
                    <div className="text-[8px] font-bold" style={{ color: accent }}>
                      {item.role} {item.role && '· '}
                      <span className="text-[#111827] font-extrabold">{item.head}</span>
                    </div>
                    {item.desc && (
                      <p className="text-[7px] leading-relaxed text-[#334155] mt-0.5">
                        {item.desc}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'achievements':
          return (
            <section key={key}>
              {renderCobaltPill('Réalisations')}
              <ul className="space-y-0.5 text-[7.5px] text-[#1E293B]">
                {cleanAchievements.slice(0, 3).map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            </section>
          );
        case 'publications':
          return (
            <section key={key}>
              {renderCobaltPill('Publications')}
              <ul className="space-y-0.5 text-[7.5px] text-[#1E293B]">
                {cleanPublications.slice(0, 3).map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
            </section>
          );
        case 'skills':
          return (
            <section key={key}>
              {renderCobaltPill('Compétences')}
              <div className="flex flex-wrap gap-1.5">
                {doc.skills.slice(0, 9).map((sk) => (
                  <span
                    key={sk.id}
                    className="px-2.5 py-0.5 rounded-full border text-[7px] font-semibold bg-white/60"
                    style={{ borderColor: accent, color: accent }}
                  >
                    {sk.name}
                  </span>
                ))}
              </div>
            </section>
          );
        case 'references':
          return (
            <section key={key}>
              {renderCobaltPill('Références')}
              <div className="grid grid-cols-2 gap-2 text-[7.5px] text-[#1E293B]">
                {refs.slice(0, 2).map((r, i) => (
                  <div key={i}>
                    <div className="font-bold">{r.name}</div>
                    {r.detail && <div className="text-[#475569]">{r.detail}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet text-[#1E293B] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] flex ${className}`}
        style={{ fontFamily, backgroundColor: '#FCFCE0' }}
      >
        {/* Left Cobalt Sidebar (34%) */}
        <aside
          className="w-[34%] shrink-0 text-white px-3.5 pb-4 pt-5 flex flex-col justify-between relative"
          style={{ backgroundColor: accent }}
        >
          <div>
            <div className="w-7 h-7 bg-[#FCFCE0] rounded-br-full -mt-5 -ml-3.5 mb-2" />
            <div className="text-[22px] font-black tracking-tight leading-none text-white">
              {titleWord}.
            </div>
            <p className="text-[7.5px] text-white/90 mt-1.5 leading-snug">
              {doc.personal.title}
              {doc.personal.location ? ` · ${doc.personal.location}` : ''}
            </p>
            <div className="space-y-3 mt-3">{asideOrder.map(renderCobaltAsideCard)}</div>
          </div>

          {/* Signature Cream Pouring Coffee Illustration */}
          <div className="pt-3 flex justify-center">
            <svg viewBox="0 0 90 64" className="w-20 h-14" fill="none">
              <rect x="40" y="0" width="8" height="24" fill="#FCFCE0" />
              <path
                d="M27 25H61C61 36 53 43 44 43C35 43 27 36 27 25Z"
                stroke="#FCFCE0"
                strokeWidth="2.2"
              />
              <path
                d="M61 28H65C68 28 69 30 69 32C69 34 67 36 64 36H60"
                stroke="#FCFCE0"
                strokeWidth="2"
              />
              <path
                d="M23 48C27 44 33 45 36 48C40 44 47 45 50 48C55 44 62 46 65 50C58 55 30 56 23 48Z"
                stroke="#FCFCE0"
                strokeWidth="2"
              />
            </svg>
          </div>
        </aside>

        {/* Right Buttercream Main Canvas (66%) */}
        <div className="flex-1 min-w-0 px-5 py-4 flex flex-col justify-between bg-[#FCFCE0]">
          <div className="space-y-2.5">
            <header className="flex items-start justify-between gap-2 pb-1">
              <div className="pt-1">
                <h1
                  className="text-[14px] font-black leading-tight"
                  style={{ color: accent }}
                >
                  {doc.personal.fullName || 'Nom Prénom'} ↘
                </h1>
                <p
                  className="text-[10.5px] font-bold leading-snug"
                  style={{ color: accent }}
                >
                  {doc.personal.title}
                </p>
              </div>
              <div className="relative shrink-0">
                <div
                  className="w-20 h-20 rounded-full overflow-hidden border-2 p-0.5 bg-white/60"
                  style={{ borderColor: accent }}
                >
                  {renderAvatarImage(
                    'w-full h-full rounded-full text-xl',
                    accent,
                    '#FFFFFF'
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-2 w-7 h-7 rounded-full border border-dashed flex items-center justify-center text-[6px] font-black uppercase bg-[#FCFCE0]"
                  style={{ borderColor: accent, color: accent }}
                >
                  PRO
                </span>
              </div>
            </header>

            <div className={isDense ? 'space-y-2' : 'space-y-2.5'}>
              {mainOrder.map(renderCobaltMainSection)}
            </div>
          </div>

          <footer
            className="pt-2 mt-2 border-t flex flex-col gap-1"
            style={{ borderColor: accent }}
          >
            <div className="flex items-center justify-between">
              <span
                className="text-[11px] font-black italic tracking-tight"
                style={{ color: accent }}
              >
                créativité
              </span>
              <span className="text-[8px] font-bold" style={{ color: accent }}>
                ✦
              </span>
            </div>
            <div
              className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[7px] font-semibold"
              style={{ color: accent }}
            >
              {doc.personal.phone && <span>{doc.personal.phone}</span>}
              {doc.personal.location && <span>• {doc.personal.location}</span>}
              {doc.personal.email && <span>• {doc.personal.email}</span>}
              {doc.personal.website && <span>• {doc.personal.website}</span>}
            </div>
          </footer>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 9 : LIME BENTO (Papier Cassé #FAF9F5 & Trèfle Vert Lime #CEE021)
     ============================================================================ */
  if (template.layout === 'lime-bento') {
    const asideOrder = filterOrderedKeys(activeSections, [
      'education',
      'skills',
      'certifications',
      'interests',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
      'languages',
      'references',
    ]);

    const renderLimeAsideSection = (key: CVSectionKey) => {
      switch (key) {
        case 'education':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold text-[#111827] mb-1">
                Formation
              </h3>
              <div className="bg-[#F0EFEA] rounded-[12px] p-2.5 space-y-2">
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id}>
                    <span
                      className="inline-block px-2 py-0.5 rounded-full text-[6.5px] font-extrabold text-[#111827] font-mono tabular-nums mb-0.5"
                      style={{ backgroundColor: accent }}
                    >
                      {edu.year}
                    </span>
                    <div className="text-[8px] font-extrabold text-[#111827] leading-tight">
                      {edu.degree}
                    </div>
                    <div className="text-[7px] text-[#4B5563]">{edu.school}</div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'skills':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold text-[#111827] mb-1">
                Compétences
              </h3>
              <div className="bg-[#F0EFEA] rounded-[12px] p-2.5 space-y-1.5">
                {doc.skills.slice(0, 5).map((sk) => {
                  const pct = Math.min(100, Math.max(35, sk.level * 20));
                  return (
                    <div key={sk.id} className="space-y-0.5">
                      <div className="flex justify-between text-[7px] font-bold text-[#111827]">
                        <span className="truncate">{sk.name}</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#D4D4D8] overflow-hidden">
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
          );
        case 'certifications':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold text-[#111827] mb-1">
                Certifications
              </h3>
              <div className="bg-[#F0EFEA] rounded-[12px] p-2.5 space-y-1 text-[7.5px]">
                {doc.certifications.slice(0, 3).map((c) => (
                  <div key={c.id} className="font-semibold text-[#1F2937]">
                    • {c.title}
                  </div>
                ))}
              </div>
            </section>
          );
        case 'interests':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold text-[#111827] mb-1">
                Expertise & Intérêts
              </h3>
              <div className="bg-[#F0EFEA] rounded-[12px] p-2.5 space-y-1">
                {cleanInterests.slice(0, 4).map((item, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[7.5px] font-bold text-[#111827]">
                    <span
                      className="w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 text-[#111827]"
                      style={{ backgroundColor: accent }}
                    >
                      ✦
                    </span>
                    <span className="truncate">{item}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    const renderLimeMainSection = (key: CVSectionKey) => {
      switch (key) {
        case 'profile':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-extrabold text-[#111827] mb-1">Profil</h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5">
                <p className="text-[7.5px] leading-relaxed text-[#374151]">
                  {doc.personal.summary}
                </p>
              </div>
            </section>
          );
        case 'experiences':
        case 'internships':
        case 'projects':
        case 'volunteering': {
          const headingMap: Record<string, string> = {
            experiences: 'Expérience professionnelle',
            internships: 'Stages',
            projects: 'Projets',
            volunteering: 'Bénévolat',
          };
          const items =
            key === 'experiences'
              ? doc.experiences.slice(0, 3).map((e) => ({
                  id: e.id,
                  title: e.role,
                  sub: e.company,
                  period: e.period,
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.slice(0, 2).map((e) => ({
                    id: e.id,
                    title: e.role,
                    sub: e.company,
                    period: e.period,
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.slice(0, 2).map((p) => ({
                      id: p.id,
                      title: p.title,
                      sub: p.role || 'Projet',
                      period: p.period,
                      desc: p.description,
                    }))
                  : doc.volunteering.slice(0, 2).map((v) => ({
                      id: v.id,
                      title: v.role,
                      sub: v.company,
                      period: v.period,
                      desc: v.description,
                    }));
          return (
            <section key={key}>
              <h3 className="text-[11px] font-extrabold text-[#111827] mb-1">
                {headingMap[key]}
              </h3>
              <div className="space-y-2">
                {items.map((item) => (
                  <div key={item.id} className="bg-[#F0EFEA] rounded-[14px] p-2.5">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div>
                        <div className="text-[8.5px] font-extrabold text-[#111827] leading-tight">
                          {item.title}
                        </div>
                        <div className="text-[7.5px] font-medium text-[#4B5563]">
                          {item.sub}
                        </div>
                      </div>
                      {item.period && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[6.5px] font-extrabold text-[#111827] font-mono tabular-nums shrink-0"
                          style={{ backgroundColor: accent }}
                        >
                          {item.period}
                        </span>
                      )}
                    </div>
                    {item.desc && (
                      <p className="text-[7px] leading-relaxed text-[#374151]">
                        {item.desc}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'achievements':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-extrabold text-[#111827] mb-1">Réalisations</h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 space-y-0.5 text-[7.5px] text-[#374151]">
                {cleanAchievements.slice(0, 3).map((a, i) => (
                  <div key={i}>• {a}</div>
                ))}
              </div>
            </section>
          );
        case 'publications':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-extrabold text-[#111827] mb-1">Publications</h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 space-y-0.5 text-[7.5px] text-[#374151]">
                {cleanPublications.slice(0, 3).map((p, i) => (
                  <div key={i}>• {p}</div>
                ))}
              </div>
            </section>
          );
        case 'languages':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-extrabold text-[#111827] mb-1">Langues</h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 flex flex-wrap gap-2 text-[7.5px]">
                {doc.languages.slice(0, 4).map((l) => (
                  <span key={l.id} className="font-bold text-[#111827]">
                    {l.name} <span className="font-normal text-[#4B5563]">({l.level})</span>
                  </span>
                ))}
              </div>
            </section>
          );
        case 'references':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-extrabold text-[#111827] mb-1">Références</h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 grid grid-cols-2 gap-2 text-[7.5px]">
                {refs.slice(0, 2).map((r, i) => (
                  <div key={i}>
                    <div className="font-bold text-[#111827]">{r.name}</div>
                    {r.detail && <div className="text-[#4B5563]">{r.detail}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet text-[#111827] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] p-4 flex gap-3.5 ${className}`}
        style={{ fontFamily, backgroundColor: '#FAF9F5' }}
      >
        {/* Left Bento Column */}
        <aside className="w-[34%] shrink-0 flex flex-col justify-between gap-2">
          <div className="space-y-2.5">
            {/* 4-Circle Lime Clover Frame + Cutout */}
            <div className="relative w-full h-32 flex items-center justify-center">
              <div className="grid grid-cols-2 gap-0.5 w-28 h-28">
                <div className="rounded-full" style={{ backgroundColor: accent }} />
                <div className="rounded-full" style={{ backgroundColor: accent }} />
                <div className="rounded-full" style={{ backgroundColor: accent }} />
                <div className="rounded-full" style={{ backgroundColor: accent }} />
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-24 h-28 rounded-xl overflow-hidden shadow-xs grayscale contrast-110">
                  {renderAvatarImage('w-full h-full text-2xl', '#18181B', '#FFFFFF')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-[#111827] text-white text-[8px] font-bold flex items-center justify-center shrink-0">
                ›
              </span>
              <span
                className="px-2.5 py-0.5 rounded-full text-[7.5px] font-bold text-[#111827] truncate"
                style={{ backgroundColor: accent }}
              >
                {doc.personal.title}
              </span>
            </div>

            <div>
              <div className="text-[11px] font-extrabold text-[#111827] leading-tight">
                Bonjour, je suis
              </div>
              <h1 className="text-[17px] font-black text-[#111827] leading-none mt-0.5">
                {doc.personal.fullName || 'Nom Prénom'}
              </h1>
            </div>

            {asideOrder.map(renderLimeAsideSection)}
          </div>
        </aside>

        {/* Right Bento Main Column */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
          <header className="grid grid-cols-12 gap-2.5 pb-1">
            <div className="col-span-6">
              <div className="text-[10.5px] font-extrabold text-[#111827] mb-1">
                Portfolio
              </div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 text-[7px] leading-snug text-[#374151]">
                  <div className="font-bold text-[#111827] truncate">
                    {doc.personal.fullName}
                  </div>
                  <div className="truncate">
                    {doc.personal.website || doc.personal.linkedin || doc.personal.email}
                  </div>
                </div>
                <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0 text-[#111827]" fill="currentColor">
                  <path d="M3 3h7v7H3V3zm2 2v3h3V5H5zm9-2h7v7h-7V3zm2 2v3h3V5h-3zM3 14h7v7H3v-7zm2 2v3h3v-3H5zm10-2h2v2h-2v-2zm3 0h3v2h-3v-2zm-3 3h3v2h-3v-2zm4 2h2v2h-2v-2zm-4 2h3v2h-3v-2z" />
                </svg>
              </div>
            </div>

            <div className="col-span-6">
              <div className="text-[10.5px] font-extrabold text-[#111827] mb-1">
                Contacts
              </div>
              <div className="space-y-1 text-[7px] text-[#374151]">
                {doc.personal.phone && (
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 text-[#111827]"
                      style={{ backgroundColor: accent }}
                    >
                      <Phone size={7.5} />
                    </span>
                    <span className="truncate">{doc.personal.phone}</span>
                  </div>
                )}
                {doc.personal.email && (
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 text-[#111827]"
                      style={{ backgroundColor: accent }}
                    >
                      <Mail size={7.5} />
                    </span>
                    <span className="truncate">{doc.personal.email}</span>
                  </div>
                )}
                {doc.personal.location && (
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 text-[#111827]"
                      style={{ backgroundColor: accent }}
                    >
                      <MapPin size={7.5} />
                    </span>
                    <span className="truncate">{doc.personal.location}</span>
                  </div>
                )}
              </div>
            </div>
          </header>

          <div className={`flex-1 flex flex-col justify-start ${isDense ? 'gap-2' : 'gap-2.5'}`}>
            {mainOrder.map(renderLimeMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 10 : BENTO CONFETTI (Cartes Ombrées UI, Tags Pastel & Dock)
     ============================================================================ */
  if (template.layout === 'confetti-bento') {
    const leftCards = filterOrderedKeys(activeSections, [
      'education',
      'skills',
      'certifications',
      'languages',
    ]);
    const rightCards = filterOrderedKeys(activeSections, [
      'experiences',
      'internships',
      'volunteering',
      'achievements',
    ]);
    const bottomCards = filterOrderedKeys(activeSections, [
      'projects',
      'publications',
      'interests',
      'references',
    ]);

    const titleBadgeWord = (doc.personal.title || 'UI/UX').split(/\s+/)[0] || 'UI/UX';
    const cardCls =
      'bg-white rounded-[15px] p-2.5 border border-[#F1F5F9] shadow-[0_4px_14px_rgba(15,23,42,0.06)]';
    const chipHeaderCls =
      'inline-block rounded-full border border-[#CBD5E1] px-2.5 py-0.5 text-[8px] font-bold text-[#1E293B] mb-1.5';

    const renderConfettiCard = (key: CVSectionKey) => {
      switch (key) {
        case 'education':
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>Formation</span>
              <div className="space-y-1.5">
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id} className="leading-snug">
                    <div className="text-[8px] font-bold" style={{ color: accent }}>
                      🎓 {edu.degree}
                    </div>
                    <div className="text-[7px] text-[#475569] pl-3.5">
                      {edu.school} | {edu.year}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'skills':
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>Compétences</span>
              <div className="flex flex-wrap gap-1">
                {doc.skills.slice(0, 8).map((sk, idx) => {
                  const bg = ['#EFF6FF', '#F3E8FF', '#ECFCCB', '#FEF9C3'][idx % 4];
                  return (
                    <span
                      key={sk.id}
                      className="px-2 py-0.5 rounded-full text-[7px] font-bold text-[#1E293B]"
                      style={{ backgroundColor: bg }}
                    >
                      {sk.name}
                    </span>
                  );
                })}
              </div>
            </section>
          );
        case 'certifications':
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>Certifications</span>
              <div className="space-y-1 text-[7.5px]">
                {doc.certifications.slice(0, 3).map((c) => (
                  <div key={c.id} className="font-semibold text-[#1E293B]">
                    • {c.title}
                  </div>
                ))}
              </div>
            </section>
          );
        case 'languages':
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>Langues</span>
              <div className="flex flex-wrap gap-1.5 text-[7.5px]">
                {doc.languages.slice(0, 4).map((l) => (
                  <span key={l.id} className="font-semibold text-[#1E293B]">
                    {l.name} <span className="text-[#64748B]">({l.level})</span>
                  </span>
                ))}
              </div>
            </section>
          );
        case 'experiences':
        case 'internships':
        case 'volunteering': {
          const headingMap: Record<string, string> = {
            experiences: 'Expérience',
            internships: 'Stages',
            volunteering: 'Bénévolat',
          };
          const items =
            key === 'experiences'
              ? doc.experiences.slice(0, 3)
              : key === 'internships'
                ? doc.internships.slice(0, 2)
                : doc.volunteering.slice(0, 2);
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>{headingMap[key]}</span>
              <div className="space-y-1.5">
                {items.map((item) => (
                  <div key={item.id} className="leading-snug">
                    <div className="text-[8px] font-bold" style={{ color: accent }}>
                      ▸ {item.role}
                    </div>
                    <div className="text-[7px] text-[#475569] pl-2.5">
                      {item.company} | {item.period}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'achievements':
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>Réalisations</span>
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {cleanAchievements.slice(0, 3).map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            </section>
          );
        case 'projects':
          return (
            <section key={key} className={`${cardCls} relative`}>
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className={chipHeaderCls}>Projets</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ECFCCB] text-[#365314] text-[7px] font-bold -rotate-2">
                  {doc.projects.length}+ Projets clés
                </span>
              </div>
              <div className="space-y-1.5">
                {doc.projects.slice(0, 3).map((p) => (
                  <div key={p.id} className="leading-snug">
                    <div className="text-[8px] font-bold" style={{ color: accent }}>
                      ☁ {p.title}
                    </div>
                    {p.description && (
                      <p className="text-[7px] text-[#475569] pl-3.5">{p.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        case 'publications':
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>Publications</span>
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {cleanPublications.slice(0, 3).map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
            </section>
          );
        case 'interests':
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>Intérêts</span>
              <div className="flex flex-wrap gap-1">
                {cleanInterests.slice(0, 5).map((item, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[7px] text-[#334155]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </section>
          );
        case 'references':
          return (
            <section key={key} className={cardCls}>
              <span className={chipHeaderCls}>Références</span>
              <div className="grid grid-cols-2 gap-2 text-[7.5px]">
                {refs.slice(0, 2).map((r, i) => (
                  <div key={i}>
                    <div className="font-bold text-[#1E293B]">{r.name}</div>
                    {r.detail && <div className="text-[#475569]">{r.detail}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    const dockTiles = [
      { label: 'Bē', bg: '#1769FF' },
      { label: 'in', bg: '#0A66C2' },
      { label: 'M', bg: '#1E293B' },
      { label: 'IG', bg: '#E1306C' },
      { label: 'Fg', bg: '#111827' },
      { label: 'Pt', bg: '#E60023' },
    ];

    return (
      <div
        className={`print-only-sheet bg-white text-[#1E293B] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] p-4 flex flex-col justify-between relative ${className}`}
        style={{ fontFamily }}
      >
        {/* Subtle UI Confetti Accents */}
        <svg
          viewBox="0 0 120 50"
          className="w-20 h-9 absolute top-3 right-4 pointer-events-none opacity-80"
          fill="none"
        >
          <circle cx="15" cy="14" r="3" fill="#F43F5E" />
          <rect x="42" y="8" width="6" height="6" rx="1.5" fill="#A855F7" transform="rotate(18 42 8)" />
          <path d="M78 24C84 16 92 28 98 18" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="108" cy="36" r="2.5" fill="#10B981" />
        </svg>

        {/* Top Identity Header */}
        <header className="flex items-center gap-3.5 pb-2 relative z-10 shrink-0">
          <div className="relative shrink-0">
            <div className="w-20 h-22 rounded-[16px] overflow-hidden shadow-[0_6px_16px_rgba(15,23,42,0.12)] border border-[#E2E8F0]">
              {renderAvatarImage('w-full h-full text-xl', accent, '#FFFFFF')}
            </div>
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#111827] text-white text-[9px] flex items-center justify-center shadow-xs">
              🎓
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center flex-wrap gap-1.5 mb-1">
              <span className="text-[22px] font-black tracking-tight leading-none text-[#111827]">
                {titleBadgeWord}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#E9D5FF] text-[#581C87] text-[7px] font-bold">
                CV
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#ECFCCB] text-[#365314] text-[7px] font-bold">
                Créatif
              </span>
            </div>
            <h1
              className="text-[12.5px] font-extrabold uppercase tracking-tight leading-tight"
              style={{ color: accent }}
            >
              {doc.personal.fullName || 'Nom Prénom'}
            </h1>
            <p className="text-[8px] font-medium text-[#475569] mt-0.5">
              {doc.personal.title}
              {doc.personal.website ? ` | ${doc.personal.website}` : ''}
            </p>
          </div>
        </header>

        {/* Modular Bento Cards */}
        <div className="flex-1 flex flex-col justify-start gap-2.5">
          <div className="grid grid-cols-12 gap-2.5">
            {activeSections.includes('profile') && (
              <section className={`${cardCls} col-span-7`}>
                <span className={chipHeaderCls}>À propos</span>
                <p className="text-[7.5px] leading-relaxed text-[#475569]">
                  {doc.personal.summary}
                </p>
              </section>
            )}
            <section
              className={`${cardCls} ${
                activeSections.includes('profile') ? 'col-span-5' : 'col-span-12'
              }`}
            >
              <span className={chipHeaderCls}>Contact</span>
              <div className="space-y-1 text-[7.5px] text-[#334155]">
                {doc.personal.email && (
                  <div className="flex items-center gap-1.5 truncate">
                    <Mail size={8.5} className="shrink-0" style={{ color: accent }} />
                    <span className="truncate">{doc.personal.email}</span>
                  </div>
                )}
                {doc.personal.phone && (
                  <div className="flex items-center gap-1.5 truncate">
                    <Phone size={8.5} className="shrink-0" style={{ color: accent }} />
                    <span className="truncate">{doc.personal.phone}</span>
                  </div>
                )}
                {doc.personal.location && (
                  <div className="flex items-center gap-1.5 truncate">
                    <MapPin size={8.5} className="shrink-0" style={{ color: accent }} />
                    <span className="truncate">{doc.personal.location}</span>
                  </div>
                )}
              </div>
            </section>
          </div>

          {(leftCards.length > 0 || rightCards.length > 0) && (
            <div className="grid grid-cols-12 gap-2.5 items-start">
              <div className="col-span-6 space-y-2">{leftCards.map(renderConfettiCard)}</div>
              <div className="col-span-6 space-y-2">{rightCards.map(renderConfettiCard)}</div>
            </div>
          )}

          {bottomCards.length > 0 && (
            <div className="space-y-2">{bottomCards.map(renderConfettiCard)}</div>
          )}
        </div>

        {/* Bottom Dock Icons */}
        <footer className="pt-2 flex items-center justify-center gap-3 shrink-0">
          {dockTiles.map((tile) => (
            <span
              key={tile.label}
              className="w-5 h-5 rounded-[6px] text-white text-[7px] font-extrabold flex items-center justify-center shadow-xs"
              style={{ backgroundColor: tile.bg }}
            >
              {tile.label}
            </span>
          ))}
        </footer>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 11 : PERIWINKLE DARK (Charbon #222325 & Pervenche Organique #9EAFF9)
     ============================================================================ */
  if (template.layout === 'periwinkle-dark') {
    const darkAsideOrder = filterOrderedKeys(activeSections, [
      'languages',
      'interests',
      'references',
    ]);
    const periwinkleMainOrder = filterOrderedKeys(activeSections, [
      'experiences',
      'internships',
      'projects',
      'education',
      'certifications',
      'volunteering',
      'achievements',
      'publications',
    ]);

    const renderPeriwinkleSection = (key: CVSectionKey) => {
      switch (key) {
        case 'experiences':
        case 'internships':
        case 'projects':
        case 'volunteering': {
          const headingMap: Record<string, string> = {
            experiences: 'Expérience professionnelle',
            internships: 'Stages',
            projects: 'Projets',
            volunteering: 'Bénévolat',
          };
          const items =
            key === 'experiences'
              ? doc.experiences.slice(0, 3).map((e) => ({
                  id: e.id,
                  title: e.role,
                  sub: `${e.company}${e.period ? ` (${e.period})` : ''}`,
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.slice(0, 2).map((e) => ({
                    id: e.id,
                    title: e.role,
                    sub: `${e.company}${e.period ? ` (${e.period})` : ''}`,
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.slice(0, 2).map((p) => ({
                      id: p.id,
                      title: p.title,
                      sub: `${p.role || 'Projet'}${p.period ? ` (${p.period})` : ''}`,
                      desc: p.description,
                    }))
                  : doc.volunteering.slice(0, 2).map((v) => ({
                      id: v.id,
                      title: v.role,
                      sub: `${v.company}${v.period ? ` (${v.period})` : ''}`,
                      desc: v.description,
                    }));
          return (
            <section key={key}>
              <h3 className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1.5 w-fit">
                {headingMap[key]}
              </h3>
              <div className={isDense ? 'space-y-1.5' : 'space-y-2'}>
                {items.map((item) => {
                  const bullets = item.desc ? splitDescriptionBullets(item.desc) : [];
                  return (
                    <div key={item.id}>
                      <div className="text-[8.5px] font-extrabold text-[#18181B]">
                        {item.title}
                      </div>
                      <div className="text-[7.5px] italic font-medium text-[#27272A]">
                        {item.sub}
                      </div>
                      {bullets.length > 0 && (
                        <ul className="mt-0.5 space-y-0.5 text-[7px] text-[#18181B]/90">
                          {bullets.slice(0, 2).map((b, bi) => (
                            <li key={bi}>• {b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }
        case 'education':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1.5 w-fit">
                Formation
              </h3>
              <div className="space-y-1.5">
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id}>
                    <div className="text-[8.5px] font-extrabold text-[#18181B]">
                      {edu.degree}
                    </div>
                    <div className="text-[7.5px] italic text-[#27272A]">
                      {edu.school} · {edu.year}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'certifications':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1 w-fit">
                Certifications
              </h3>
              <div className="space-y-0.5 text-[7.5px] text-[#18181B]">
                {doc.certifications.slice(0, 3).map((c) => (
                  <div key={c.id}>
                    • <span className="font-bold">{c.title}</span> ({c.issuer})
                  </div>
                ))}
              </div>
            </section>
          );
        case 'achievements':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1 w-fit">
                Réalisations
              </h3>
              <ul className="space-y-0.5 text-[7.5px] text-[#18181B]">
                {cleanAchievements.slice(0, 3).map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            </section>
          );
        case 'publications':
          return (
            <section key={key}>
              <h3 className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1 w-fit">
                Publications
              </h3>
              <ul className="space-y-0.5 text-[7.5px] text-[#18181B]">
                {cleanPublications.slice(0, 3).map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
            </section>
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet bg-[#222325] text-white w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] p-4 flex flex-col justify-between relative ${className}`}
        style={{ fontFamily }}
      >
        {/* Top Charcoal Section: Contact Pill + About + Framed Circular Photo */}
        <div className="flex items-start justify-between gap-3 shrink-0 relative z-10">
          <div className="flex-1 min-w-0 space-y-3">
            <div className="inline-flex items-center gap-2.5 bg-[#F4F4F0] text-[#18181B] rounded-full pl-1.5 pr-4 py-1 text-[7.5px] font-semibold max-w-full">
              <span
                className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-[#18181B] font-black text-[9px]"
                style={{ backgroundColor: accent }}
              >
                •
              </span>
              <span className="truncate">
                {[doc.personal.phone, doc.personal.email].filter(Boolean).join('   ')}
              </span>
            </div>

            {activeSections.includes('profile') && (
              <div className="pr-2 relative">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-[11px] font-black uppercase tracking-tight text-white border-b border-white/40 pb-0.5">
                    À propos
                  </h3>
                  <svg viewBox="0 0 38 18" className="w-7 h-3.5" fill="none">
                    <path
                      d="M34 4C24 2 14 6 4 12M4 12L10 7M4 12L11 15"
                      stroke="#FFFFFF"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <p className="text-[7.5px] leading-relaxed text-white/85">
                  {doc.personal.summary}
                </p>
              </div>
            )}
          </div>

          <div className="w-32 h-32 rounded-[26px] rounded-br-none bg-[#F4F4F0] p-2 shrink-0 shadow-md">
            <div className="w-full h-full rounded-full overflow-hidden grayscale contrast-115">
              {renderAvatarImage('w-full h-full text-2xl', '#222325', '#FFFFFF')}
            </div>
          </div>
        </div>

        {/* Lower Split: Large Organic Periwinkle Card + Right Dark Skill Cutout */}
        <div className="flex-1 flex gap-3 mt-3 min-h-0">
          <div
            className="flex-1 min-w-0 rounded-[28px] p-4 flex flex-col justify-between text-[#18181B]"
            style={{ backgroundColor: accent }}
          >
            <div>
              <header className="mb-3 text-right">
                <h1 className="text-[20px] font-black uppercase tracking-tight leading-none text-[#18181B]">
                  {doc.personal.fullName || 'Nom Prénom'}
                </h1>
                <p className="text-[9.5px] italic font-medium uppercase tracking-[0.18em] text-[#18181B]/90 mt-1">
                  {doc.personal.title}
                </p>
              </header>

              <div className={isDense ? 'space-y-2' : 'space-y-2.5'}>
                {periwinkleMainOrder.map(renderPeriwinkleSection)}
              </div>
            </div>
          </div>

          {/* Right Dark Skill & Secondary Cutout */}
          {(activeSections.includes('skills') || darkAsideOrder.length > 0) && (
            <aside className="w-[31%] shrink-0 bg-[#222325] text-white rounded-tl-[26px] pl-1 pt-2 flex flex-col justify-end gap-3">
              {activeSections.includes('skills') && (
                <section>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[11px] font-black uppercase tracking-tight text-white border-b border-white/50 pb-0.5">
                      Compétences
                    </h3>
                    <span className="text-white text-[10px]">✦</span>
                  </div>
                  <div className="space-y-1.5">
                    {doc.skills.slice(0, 7).map((sk) => (
                      <div
                        key={sk.id}
                        className="w-full rounded-full border border-white/80 py-1 px-2 text-center text-[7px] font-medium text-white truncate"
                      >
                        {sk.name}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {darkAsideOrder.map((key) => {
                if (key === 'languages') {
                  return (
                    <section key={key}>
                      <h4 className="text-[9px] font-black uppercase text-white/90 mb-1">
                        Langues
                      </h4>
                      <div className="space-y-0.5 text-[7px] text-white/80">
                        {doc.languages.slice(0, 4).map((l) => (
                          <div key={l.id} className="flex justify-between">
                            <span>{l.name}</span>
                            <span>{l.level}</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                }
                if (key === 'interests') {
                  return (
                    <section key={key}>
                      <h4 className="text-[9px] font-black uppercase text-white/90 mb-1">
                        Intérêts
                      </h4>
                      <div className="text-[7px] text-white/80">
                        {cleanInterests.slice(0, 4).join(' · ')}
                      </div>
                    </section>
                  );
                }
                if (key === 'references') {
                  return (
                    <section key={key}>
                      <h4 className="text-[9px] font-black uppercase text-white/90 mb-1">
                        Références
                      </h4>
                      {refs.slice(0, 2).map((r, i) => (
                        <div key={i} className="text-[7px] text-white/80">
                          <span className="font-bold text-white">{r.name}</span>
                        </div>
                      ))}
                    </section>
                  );
                }
                return null;
              })}
            </aside>
          )}
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 12 : AMBER CREAM (Crème Abricot #FDF5E6, Halo Pêche & Frise Pointillée)
     ============================================================================ */
  if (template.layout === 'amber-cream') {
    const leftOrder = filterOrderedKeys(activeSections, [
      'experiences',
      'internships',
      'projects',
      'education',
      'volunteering',
      'publications',
    ]);
    const rightOrder = filterOrderedKeys(activeSections, [
      'skills',
      'certifications',
      'achievements',
      'languages',
      'interests',
      'references',
    ]);

    const haloCardStyle: React.CSSProperties = {
      background: 'linear-gradient(145deg, #FFFDF8 0%, #FEF3DF 100%)',
      boxShadow: 'inset 0 0 22px rgba(245, 184, 108, 0.34)',
      border: '1px solid rgba(245, 184, 108, 0.55)',
    };

    const contactChips = [
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.location, Icon: MapPin },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
    ].filter((c) => Boolean(c.val?.trim()));

    const renderAmberTimelineSection = (
      title: string,
      items: { id: string; role: string; org: string; period?: string }[]
    ) => (
      <section>
        <h3 className="text-[10.5px] font-extrabold mb-2" style={{ color: accent }}>
          {title}
        </h3>
        <div
          className="border-l border-dashed pl-3 space-y-2"
          style={{ borderColor: '#B89B78' }}
        >
          {items.map((item) => (
            <div key={item.id} className="leading-snug">
              <div className="text-[8.5px] font-extrabold text-[#1F2937]">{item.role}</div>
              <div className="text-[7.5px] text-[#374151]">{item.org}</div>
              {item.period && (
                <div className="text-[7px] text-[#6B7280] font-mono tabular-nums">
                  {item.period}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    );

    const renderAmberLeftSection = (key: CVSectionKey) => {
      switch (key) {
        case 'experiences':
          return (
            <React.Fragment key={key}>
              {renderAmberTimelineSection(
                'Expérience professionnelle',
                doc.experiences.slice(0, 4).map((e) => ({
                  id: e.id,
                  role: e.role,
                  org: e.company,
                  period: e.period,
                }))
              )}
            </React.Fragment>
          );
        case 'internships':
          return (
            <React.Fragment key={key}>
              {renderAmberTimelineSection(
                'Stages',
                doc.internships.slice(0, 3).map((e) => ({
                  id: e.id,
                  role: e.role,
                  org: e.company,
                  period: e.period,
                }))
              )}
            </React.Fragment>
          );
        case 'projects':
          return (
            <React.Fragment key={key}>
              {renderAmberTimelineSection(
                'Projets',
                doc.projects.slice(0, 3).map((p) => ({
                  id: p.id,
                  role: p.title,
                  org: p.role || p.description,
                  period: p.period,
                }))
              )}
            </React.Fragment>
          );
        case 'volunteering':
          return (
            <React.Fragment key={key}>
              {renderAmberTimelineSection(
                'Bénévolat',
                doc.volunteering.slice(0, 3).map((v) => ({
                  id: v.id,
                  role: v.role,
                  org: v.company,
                  period: v.period,
                }))
              )}
            </React.Fragment>
          );
        case 'education':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold mb-1.5" style={{ color: accent }}>
                Formation
              </h3>
              <div className="space-y-1.5">
                {doc.education.slice(0, 3).map((edu) => (
                  <div key={edu.id} className="leading-snug">
                    <div className="text-[8.5px] font-extrabold text-[#1F2937]">
                      {edu.degree}
                    </div>
                    <div className="text-[7.5px] italic text-[#374151]">{edu.school}</div>
                    <div className="text-[7px] text-[#6B7280] font-mono tabular-nums">
                      {edu.year}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'publications':
          return (
            <section key={key}>
              <h3 className="text-[10.5px] font-extrabold mb-1" style={{ color: accent }}>
                Publications
              </h3>
              <ul className="space-y-0.5 text-[7.5px] text-[#374151]">
                {cleanPublications.slice(0, 3).map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
            </section>
          );
        default:
          return null;
      }
    };

    const renderAmberRightSection = (key: CVSectionKey) => {
      switch (key) {
        case 'skills':
          return (
            <section key={key}>
              <h3
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 w-fit"
                style={{ color: accent }}
              >
                Compétences
              </h3>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                {doc.skills.slice(0, 8).map((sk) => (
                  <div key={sk.id} className="flex items-center gap-1.5 text-[7.5px] font-semibold text-[#1F2937]">
                    <span
                      className="w-1.5 h-1.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span className="truncate">{sk.name}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'certifications':
          return (
            <section key={key}>
              <h3
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 w-fit"
                style={{ color: accent }}
              >
                Certifications
              </h3>
              <div className="space-y-1 text-[7.5px] text-[#374151]">
                {doc.certifications.slice(0, 3).map((c) => (
                  <div key={c.id} className="flex items-start gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-[2px] mt-1 shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span>
                      <strong className="text-[#1F2937]">{c.title}</strong> · {c.issuer}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'achievements':
          return (
            <section key={key}>
              <h3
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 w-fit"
                style={{ color: accent }}
              >
                Distinctions
              </h3>
              <div className="space-y-1 text-[7px] leading-snug text-[#374151]">
                {cleanAchievements.slice(0, 3).map((a, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-[2px] mt-1 shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span>{a}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'languages':
          return (
            <section key={key}>
              <h3
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 w-fit"
                style={{ color: accent }}
              >
                Langues
              </h3>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[7.5px]">
                {doc.languages.slice(0, 4).map((l) => (
                  <div key={l.id} className="font-semibold text-[#1F2937]">
                    {l.name} <span className="font-normal text-[#6B7280]">({l.level})</span>
                  </div>
                ))}
              </div>
            </section>
          );
        case 'interests':
          return (
            <section key={key}>
              <h3
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1 w-fit"
                style={{ color: accent }}
              >
                Intérêts
              </h3>
              <p className="text-[7.5px] text-[#374151]">
                {cleanInterests.slice(0, 5).join(' · ')}
              </p>
            </section>
          );
        case 'references':
          return (
            <section key={key}>
              <h3
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1 w-fit"
                style={{ color: accent }}
              >
                Références
              </h3>
              <div className="space-y-1 text-[7.5px]">
                {refs.slice(0, 2).map((r, i) => (
                  <div key={i}>
                    <span className="font-bold text-[#1F2937]">{r.name}</span>
                    {r.detail && <span className="text-[#4B5563]"> · {r.detail}</span>}
                  </div>
                ))}
              </div>
            </section>
          );
        default:
          return null;
      }
    };

    return (
      <div
        className={`print-only-sheet text-[#1F2937] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] p-4 flex flex-col justify-between gap-2.5 ${className}`}
        style={{ fontFamily, backgroundColor: '#FDF5E6' }}
      >
        {/* Top Warm Halo Hero Card */}
        <header
          className="grid grid-cols-12 gap-3 rounded-[20px] p-3.5 shrink-0"
          style={haloCardStyle}
        >
          <div className="col-span-8 flex flex-col justify-center">
            <div className="flex flex-wrap gap-1 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full border border-[#E5B87B] bg-white/70 text-[6.5px] font-semibold text-[#7C4A15]">
                {doc.personal.title}
              </span>
              {doc.personal.location && (
                <span className="px-2.5 py-0.5 rounded-full border border-[#E5B87B] bg-white/70 text-[6.5px] font-semibold text-[#7C4A15]">
                  {doc.personal.location}
                </span>
              )}
            </div>
            <h1
              className="text-[21px] font-black uppercase tracking-tight leading-none"
              style={{ color: accent }}
            >
              {doc.personal.fullName || 'Nom Prénom'}
            </h1>
            {activeSections.includes('profile') && (
              <p className="text-[7.5px] leading-relaxed text-[#374151] mt-1.5">
                {doc.personal.summary}
              </p>
            )}
          </div>

          <div className="col-span-4 flex justify-end">
            <div
              className="w-full h-28 rounded-[16px] overflow-hidden shadow-xs"
              style={{
                background: `linear-gradient(180deg, ${accent} 0%, #9A540B 100%)`,
              }}
            >
              {renderAvatarImage('w-full h-full text-2xl', accent, '#FFFFFF')}
            </div>
          </div>
        </header>

        {/* Middle Bento Body */}
        <div className="grid grid-cols-12 gap-3 flex-1">
          <div
            className="col-span-7 rounded-[20px] p-3.5 flex flex-col justify-start gap-2.5"
            style={haloCardStyle}
          >
            {leftOrder.map(renderAmberLeftSection)}
          </div>

          <div className="col-span-5 flex flex-col justify-start gap-2.5 pt-1">
            {rightOrder.map(renderAmberRightSection)}
          </div>
        </div>

        {/* Bottom Centered Contact Halo Card */}
        {contactChips.length > 0 && (
          <footer
            className="rounded-[18px] px-4 py-2 text-center shrink-0"
            style={haloCardStyle}
          >
            <div
              className="text-[10px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 mx-auto w-fit"
              style={{ color: accent }}
            >
              Contact
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[7.5px] text-[#374151]">
              {contactChips.map((chip, i) => {
                const Icon = chip.Icon;
                return (
                  <div key={i} className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-[4px] flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: accent }}
                    >
                      <Icon size={8.5} />
                    </span>
                    <span className="truncate">{chip.val}</span>
                  </div>
                );
              })}
            </div>
          </footer>
        )}
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 6 : SAM MONOCHROME (Dôme Anthracite #333333 & Gris Doux #EAEAEA)
     ============================================================================ */
  const contactRows = [
    { val: doc.personal.phone, Icon: Phone },
    { val: doc.personal.email, Icon: Mail },
    { val: doc.personal.location, Icon: MapPin },
    { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
  ].filter((c) => Boolean(c.val?.trim()));

  const samAsideOrder = filterOrderedKeys(activeSections, [
    'education',
    'certifications',
    'references',
  ]);
  const samMainTopOrder = filterOrderedKeys(activeSections, [
    'profile',
    'experiences',
    'internships',
    'projects',
    'volunteering',
    'achievements',
    'publications',
    'skills',
  ]);
  const samMainBottomOrder = filterOrderedKeys(activeSections, [
    'languages',
    'interests',
  ]);

  const renderSamCircleHeader = (
    title: string,
    Icon: React.ComponentType<{ size?: number }>,
    onDark = false
  ) => (
    <div className="flex items-center gap-2 mb-2">
      <span
        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
          onDark ? 'bg-white' : 'text-white'
        }`}
        style={onDark ? { color: accent } : { backgroundColor: accent }}
      >
        <Icon size={10} />
      </span>
      <h3
        className={`text-[10.5px] font-extrabold uppercase tracking-wide ${
          onDark ? 'text-white' : 'text-[#111827]'
        }`}
      >
        {title}
      </h3>
    </div>
  );

  const renderSamAsideSection = (key: CVSectionKey) => {
    switch (key) {
      case 'education':
        return (
          <section key={key}>
            {renderSamCircleHeader('Formation', GraduationCap, true)}
            <div className="space-y-2">
              {doc.education.slice(0, 3).map((edu) => (
                <div key={edu.id} className="leading-snug">
                  <div className="text-[8.5px] font-extrabold uppercase text-white">
                    {edu.school}
                  </div>
                  <div className="text-[7.5px] text-white/85">{edu.degree}</div>
                  <div className="text-[7.5px] font-mono text-white/70 tabular-nums">
                    {edu.year}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      case 'certifications':
        return (
          <section key={key}>
            {renderSamCircleHeader('Certifications', Award, true)}
            <div className="space-y-1.5">
              {doc.certifications.slice(0, 3).map((c) => (
                <div key={c.id} className="leading-snug">
                  <div className="text-[8px] font-extrabold uppercase text-white">
                    {c.title}
                  </div>
                  <div className="text-[7.5px] text-white/80">
                    {c.issuer}
                    {c.year ? ` · ${c.year}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      case 'references':
        return (
          <section key={key}>
            {renderSamCircleHeader('Références', Users, true)}
            <div className="space-y-2">
              {refs.map((r, i) => (
                <div key={i} className="leading-snug">
                  <div className="text-[8.5px] font-extrabold uppercase text-white">
                    {r.name}
                  </div>
                  {r.detail && (
                    <div className="text-[7.5px] text-white/85">{r.detail}</div>
                  )}
                  {r.meta && (
                    <div className="text-[7px] text-white/70">{r.meta}</div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      default:
        return null;
    }
  };

  const renderSamEntryList = (
    title: string,
    Icon: React.ComponentType<{ size?: number }>,
    items: { id: string; title: string; period?: string; sub?: string; desc?: string }[]
  ) => (
    <section>
      {renderSamCircleHeader(title, Icon, false)}
      <div className={isDense ? 'space-y-2' : 'space-y-2.5'}>
        {items.map((item) => (
          <div key={item.id}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[8.5px] font-extrabold uppercase text-[#111827]">
                {item.title}
              </span>
              {item.period && (
                <span className="text-[7.5px] italic text-[#374151] font-mono tabular-nums shrink-0">
                  {item.period}
                </span>
              )}
            </div>
            {item.sub && (
              <div className="text-[8px] font-medium text-[#374151]">{item.sub}</div>
            )}
            {item.desc && (
              <p className="text-[7.5px] leading-relaxed text-[#6B7280] mt-0.5">
                {item.desc}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );

  const renderSamMainSection = (key: CVSectionKey) => {
    switch (key) {
      case 'profile':
        return (
          <section key={key}>
            {renderSamCircleHeader('À propos', User, false)}
            <p className="text-[8px] leading-relaxed text-[#4B5563]">
              {doc.personal.summary}
            </p>
          </section>
        );
      case 'experiences':
        return (
          <React.Fragment key={key}>
            {renderSamEntryList(
              'Expérience professionnelle',
              Briefcase,
              doc.experiences.slice(0, 3).map((e) => ({
                id: e.id,
                title: e.role,
                period: e.period,
                sub: `${e.company}${e.location ? ` / ${e.location}` : ''}`,
                desc: e.description,
              }))
            )}
          </React.Fragment>
        );
      case 'internships':
        return (
          <React.Fragment key={key}>
            {renderSamEntryList(
              'Stages',
              Layers,
              doc.internships.slice(0, 3).map((e) => ({
                id: e.id,
                title: e.role,
                period: e.period,
                sub: `${e.company}${e.location ? ` / ${e.location}` : ''}`,
                desc: e.description,
              }))
            )}
          </React.Fragment>
        );
      case 'projects':
        return (
          <React.Fragment key={key}>
            {renderSamEntryList(
              'Projets',
              Sparkles,
              doc.projects.slice(0, 3).map((p) => ({
                id: p.id,
                title: p.title,
                period: p.period,
                sub: p.role,
                desc: p.description,
              }))
            )}
          </React.Fragment>
        );
      case 'volunteering':
        return (
          <React.Fragment key={key}>
            {renderSamEntryList(
              'Bénévolat',
              Heart,
              doc.volunteering.slice(0, 3).map((v) => ({
                id: v.id,
                title: v.role,
                period: v.period,
                sub: `${v.company}${v.location ? ` / ${v.location}` : ''}`,
                desc: v.description,
              }))
            )}
          </React.Fragment>
        );
      case 'achievements':
        return (
          <section key={key}>
            {renderSamCircleHeader('Réalisations', Trophy, false)}
            <ul className="space-y-1 text-[8px] text-[#374151]">
              {cleanAchievements.slice(0, 4).map((a, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span>•</span>
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      case 'publications':
        return (
          <section key={key}>
            {renderSamCircleHeader('Publications', BookOpen, false)}
            <ul className="space-y-1 text-[8px] text-[#374151]">
              {cleanPublications.slice(0, 4).map((p, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span>•</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      case 'skills':
        return (
          <section key={key}>
            {renderSamCircleHeader('Compétences', PieChart, false)}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {doc.skills.slice(0, 8).map((sk) => {
                const pct = Math.min(100, Math.max(30, sk.level * 20));
                return (
                  <div key={sk.id} className="flex items-center gap-2">
                    <span className="text-[7.5px] font-semibold text-[#1F2937] truncate flex-1">
                      {sk.name}
                    </span>
                    <div className="w-16 h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden shrink-0">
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
        );
      default:
        return null;
    }
  };

  return (
    <div
      className={`print-only-sheet bg-white text-[#1F2937] w-full aspect-[210/297] shadow-sm border border-[#DCE7F0] flex ${className}`}
      style={{ fontFamily }}
    >
      <aside className="w-[35%] shrink-0 bg-[#EAEAEA] text-[#1F2937] flex flex-col justify-between">
        <div>
          <div
            className="text-white pt-5 pb-12 px-3 text-center rounded-b-[40px]"
            style={{ backgroundColor: accent }}
          >
            <h1 className="text-[14.5px] font-extrabold uppercase tracking-tight leading-tight">
              {doc.personal.fullName || 'Nom Prénom'}
            </h1>
            <p className="text-[8px] uppercase tracking-[0.14em] text-white/85 mt-1">
              {doc.personal.title}
            </p>
          </div>

          <div className="-mt-10 flex justify-center px-3">
            <div
              className="w-26 h-26 rounded-full border-[5px] bg-white overflow-hidden shadow-sm"
              style={{ borderColor: accent }}
            >
              {renderAvatarImage('w-full h-full text-2xl', '#E5E7EB', accent)}
            </div>
          </div>

          {contactRows.length > 0 && (
            <section className="px-4 pt-4 pb-3">
              {renderSamCircleHeader('Contact', User, false)}
              <div className="space-y-1.5">
                {contactRows.map((row, idx) => {
                  const Icon = row.Icon;
                  return (
                    <div key={idx} className="flex items-start gap-2 text-[8px]">
                      <Icon size={9.5} className="shrink-0 mt-0.5 text-[#374151]" />
                      <span className="text-[#1F2937] break-all">{row.val}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {samAsideOrder.length > 0 && (
          <div
            className="text-white rounded-t-[105px] pt-9 pb-5 px-4 space-y-3.5 mt-2 flex-1"
            style={{ backgroundColor: accent }}
          >
            {samAsideOrder.map(renderSamAsideSection)}
          </div>
        )}
      </aside>

      <div className="flex-1 min-w-0 bg-white px-5 py-6 flex flex-col justify-between">
        <div className={isDense ? 'space-y-2.5' : 'space-y-3.5'}>
          {samMainTopOrder.map(renderSamMainSection)}
        </div>

        {samMainBottomOrder.length > 0 && (
          <div className="grid grid-cols-2 gap-4 pt-3">
            {samMainBottomOrder.includes('languages') && (
              <section>
                {renderSamCircleHeader('Langues', Globe, false)}
                <ul className="space-y-1 text-[8px] font-bold uppercase text-[#1F2937]">
                  {doc.languages.slice(0, 4).map((l) => (
                    <li key={l.id} className="truncate">
                      • {l.name}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {samMainBottomOrder.includes('interests') && (
              <section>
                {renderSamCircleHeader('Loisirs', Flag, false)}
                <ul className="space-y-1 text-[8px] font-bold uppercase text-[#1F2937]">
                  {cleanInterests.slice(0, 4).map((item, idx) => (
                    <li key={idx} className="truncate">
                      • {item}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
