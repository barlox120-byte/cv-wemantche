import React from 'react';
import {
  BookOpen,
  Camera,
  Globe,
  Heart,
  Mail,
  MapPin,
  Palette,
  Phone,
  Sparkles,
} from 'lucide-react';
import { CVSectionKey } from '../../../types/wemantche';
import {
  ColumnSectionSlice,
  DeterministicQrSvg,
  filterOrderedKeys,
  getPageColumnSlices,
  sliceItemsForPage,
  splitSummaryParagraphs,
  TemplateRenderProps,
  withContinuationTitle,
} from '../cvShared';

export function renderCreativeAndBentoTemplate(
  props: TemplateRenderProps
): React.ReactNode | null {
  const {
    doc,
    template,
    accent,
    fontFamily,
    refs,
    activeSections,
    isDense,
    density,
    cleanPublications,
    cleanAchievements,
    cleanInterests,
    isMeasurePass,
    pageSlice,
    renderAvatarImage,
  } = props;

  const tight = isDense || density >= 1;
  const compact = density >= 2;
  const ultra = density >= 3;
  const isFirstPage = isMeasurePass || !pageSlice || pageSlice.isFirstPage;
  const isLastPage = isMeasurePass || !pageSlice || pageSlice.isLastPage;
  const pageNum = pageSlice ? pageSlice.pageIndex + 1 : 1;
  const totalPages = pageSlice ? pageSlice.totalPages : 1;
  const summaryParagraphs = splitSummaryParagraphs(doc.personal.summary);

  /* ============================================================================
     MODÈLE 7 : HELENE GRID (Cahier Quadrillé, Étiquettes Fluo & Post-it)
     ============================================================================ */
  if (template.layout === 'helene-grid') {
    const contactRows = [
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.phone, Icon: Phone },
      {
        val:
          doc.personal.website || doc.personal.linkedin || doc.personal.location,
        Icon: Globe,
      },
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

    const leftSlices = getPageColumnSlices(props, 'aside', leftOrder);
    const rightSlices = getPageColumnSlices(props, 'main', rightOrder);

    const renderHighlighterBadge = (title: string, tilt = '-2deg') => (
      <span
        className="inline-block px-3 py-0.5 text-[10px] font-bold italic tracking-tight text-[#111827] shadow-[0_1px_0_rgba(17,24,39,0.12)]"
        style={{ backgroundColor: accent, transform: `rotate(${tilt})` }}
      >
        {title}
      </span>
    );

    const renderHeleneLeftSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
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
          const rawRows =
            key === 'experiences'
              ? doc.experiences.map((e) => ({
                  id: e.id,
                  period: e.period,
                  org: e.company,
                  role: e.role,
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.map((e) => ({
                    id: e.id,
                    period: e.period,
                    org: e.company,
                    role: e.role,
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.map((p) => ({
                      id: p.id,
                      period: p.period || 'Projet',
                      org: p.title,
                      role: p.role,
                      desc: p.description,
                    }))
                  : doc.volunteering.map((v) => ({
                      id: v.id,
                      period: v.period,
                      org: v.company,
                      role: v.role,
                      desc: v.description,
                    }));
          const rows = sliceItemsForPage(rawRows, slice);
          if (rows.length === 0) return null;

          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className="relative pb-2 border-b border-[#1E293B]/80 last:border-b-0"
            >
              <div
                data-cv-sec-head="true"
                className="flex items-center justify-between mb-1.5"
              >
                {renderHighlighterBadge(
                  withContinuationTitle(headingMap[key], slice.isContinuation),
                  '-2deg'
                )}
                {key === 'experiences' && !slice.isContinuation && (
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
              <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
                {rows.map((row, idx) => (
                  <div
                    key={row.id}
                    data-cv-item={idx}
                    className="grid grid-cols-12 gap-1.5 items-start"
                  >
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
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className="pt-1.5"
            >
              <div data-cv-sec-head="true" className="mb-1.5 flex justify-center">
                {renderHighlighterBadge(
                  withContinuationTitle('Compétences', slice.isContinuation),
                  '2deg'
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 justify-center">
                {items.map((sk, idx) => {
                  const isDark = (slice.startIndex + idx) % 2 === 0;
                  return (
                    <span
                      key={sk.id}
                      data-cv-item={idx}
                      className={`px-2 py-0.5 rounded-full text-[7px] font-semibold leading-tight border border-[#1E293B] ${
                        isDark
                          ? 'bg-[#1E293B] text-white'
                          : 'bg-white text-[#1E293B]'
                      }`}
                    >
                      {sk.name}
                    </span>
                  );
                })}
              </div>
            </section>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className="pt-1.5"
            >
              <div data-cv-sec-head="true" className="mb-1.5">
                {renderHighlighterBadge(
                  withContinuationTitle('Langues', slice.isContinuation),
                  '-1.5deg'
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {items.map((l, idx) => (
                  <span
                    key={l.id}
                    data-cv-item={idx}
                    className="px-2 py-0.5 rounded-full border border-[#1E293B] bg-white text-[7px] font-semibold text-[#1E293B]"
                  >
                    {l.name} · {l.level}
                  </span>
                ))}
              </div>
            </section>
          );
        }
        default:
          return null;
      }
    };

    const renderHeleneRightSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="relative pb-2 border-b border-[#1E293B]/80"
            >
              <div
                data-cv-sec-head="true"
                className="flex items-center justify-center mb-1.5"
              >
                {renderHighlighterBadge(
                  withContinuationTitle('Formation', slice.isContinuation),
                  '1.5deg'
                )}
              </div>
              <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx}>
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
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="pb-2 border-b border-[#1E293B]/80"
            >
              <div data-cv-sec-head="true" className="mb-1.5">
                {renderHighlighterBadge(
                  withContinuationTitle('Certifications', slice.isContinuation),
                  '-1deg'
                )}
              </div>
              <div className="space-y-1 text-[7.5px]">
                {items.map((c, idx) => (
                  <div
                    key={c.id}
                    data-cv-item={idx}
                    className="flex justify-between gap-2"
                  >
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
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="pb-2 border-b border-[#1E293B]/80"
            >
              <div data-cv-sec-head="true" className="mb-1.5 flex justify-center">
                {renderHighlighterBadge(
                  withContinuationTitle('Loisirs', slice.isContinuation),
                  '1.5deg'
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {items.map((item, idx) => {
                  const icons = [Palette, BookOpen, Camera, Sparkles, Globe, Heart];
                  const HobbyIcon = icons[(slice.startIndex + idx) % icons.length];
                  return (
                    <div
                      key={idx}
                      data-cv-item={idx}
                      className="flex items-center gap-1.5 min-w-0"
                    >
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
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="pb-2 border-b border-[#1E293B]/80"
            >
              <div data-cv-sec-head="true" className="mb-1.5">
                {renderHighlighterBadge(
                  withContinuationTitle('Réalisations', slice.isContinuation),
                  '-1.5deg'
                )}
              </div>
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={idx} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="pb-2 border-b border-[#1E293B]/80"
            >
              <div data-cv-sec-head="true" className="mb-1.5">
                {renderHighlighterBadge(
                  withContinuationTitle('Publications', slice.isContinuation),
                  '1deg'
                )}
              </div>
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={idx} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="pb-2 border-b border-[#1E293B]/80"
            >
              <div data-cv-sec-head="true" className="mb-1.5">
                {renderHighlighterBadge(
                  withContinuationTitle('Références', slice.isContinuation),
                  '-1deg'
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 text-[7.5px]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <div className="font-bold text-[#0F172A]">{r.name}</div>
                    {r.detail && <div className="text-[#475569]">{r.detail}</div>}
                    {r.meta && <div className="text-[#64748B] text-[6.5px]">{r.meta}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        className="flex-1 w-full bg-white text-[#1E293B] p-3.5 flex flex-col"
        style={{
          fontFamily,
          backgroundImage:
            'linear-gradient(to right, #E2E8F0 1px, transparent 1px), linear-gradient(to bottom, #E2E8F0 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
        data-next-aside-top="70"
        data-next-main-top="70"
        data-bottom-safe="38"
      >
        <div className="flex-1 border border-[#1E293B] rounded-[16px] bg-white/50 flex flex-col justify-between overflow-hidden">
          {isFirstPage ? (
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
                <div className="relative z-10 w-26 h-28 rounded-t-[26px] rounded-b-md overflow-hidden shadow-xs">
                  {renderAvatarImage('w-full h-full text-2xl', '#1E293B', '#FFFFFF')}
                </div>
              </div>

              <div className="col-span-7 p-3 flex flex-col justify-center">
                <div className="text-center pb-2">
                  <h1 className="text-[19px] font-black italic tracking-tight text-[#0F172A] leading-tight">
                    {doc.personal.fullName || 'Hélène Moreau'}
                  </h1>
                  <p className="text-[8px] font-medium text-[#334155] mt-0.5">
                    {doc.personal.title}
                    {doc.personal.location ? ` · ${doc.personal.location}` : ''}
                  </p>
                </div>

                {activeSections.includes('profile') && (
                  <div className="border-t border-[#1E293B]/70 pt-2 relative">
                    <div className="flex items-center justify-center mb-1">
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
          ) : (
            <header className="border-b border-[#1E293B] px-4 py-2 bg-white/80 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {renderHighlighterBadge(doc.personal.fullName || 'CV', '-1.5deg')}
                <span className="text-[8px] italic text-[#334155] truncate">
                  {doc.personal.title}
                </span>
              </div>
              <span className="text-[7.5px] font-mono tabular-nums text-[#334155] shrink-0">
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}

          <div className="grid grid-cols-12 flex-1 min-h-0">
            <aside
              data-cv-col-wrap="aside"
              className="col-span-5 border-r border-[#1E293B] p-3 flex flex-col justify-start gap-2 self-stretch"
            >
              {leftSlices.map(renderHeleneLeftSection)}
            </aside>

            <div
              data-cv-col-wrap="main"
              className="col-span-7 flex flex-col justify-between self-stretch"
            >
              <div className={`p-3 ${compact ? 'space-y-1.5' : 'space-y-2'} flex-1`}>
                {rightSlices.map(renderHeleneRightSection)}
              </div>

              {isFirstPage && contactRows.length > 0 && (
                <div data-cv-p1-bottom="main" className="p-3 pt-1.5 flex justify-center">
                  <div
                    className="relative w-full max-w-[232px] px-4 py-2.5 -rotate-1 shadow-sm"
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
                    <div className="text-[11.5px] font-black italic text-[#0F172A] text-center mb-1">
                      Contact
                    </div>
                    <div className="space-y-1">
                      {contactRows.map((row, idx) => {
                        const Icon = row.Icon;
                        return (
                          <div
                            key={idx}
                            className="flex items-center gap-2 text-[7.5px] font-medium text-[#1E293B]"
                          >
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

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const titleWord = (doc.personal.title || 'Design').split(/[\s/·]+/)[0] || 'Design';

    const renderCobaltPill = (label: string) => (
      <div
        data-cv-sec-head="true"
        className="inline-flex items-center gap-1.5 px-4 py-0.5 rounded-full text-white text-[9px] font-extrabold tracking-tight mb-1.5"
        style={{ backgroundColor: accent }}
      >
        <span>{label}</span>
        <span className="text-[8px] opacity-85">↘</span>
      </div>
    );

    const renderCobaltAsideCard = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      const labelMap: Record<string, string> = {
        education: 'Diplômes',
        certifications: 'Certifications',
        languages: 'Langues',
        interests: 'Intérêts',
      };
      const items =
        key === 'education'
          ? sliceItemsForPage(doc.education, slice)
          : key === 'certifications'
            ? sliceItemsForPage(doc.certifications, slice)
            : key === 'languages'
              ? sliceItemsForPage(doc.languages, slice)
              : sliceItemsForPage(cleanInterests, slice);
      if (items.length === 0) return null;

      return (
        <section
          key={`${key}-${slice.startIndex}`}
          data-cv-sec={key}
          data-cv-col="aside"
          className="relative pt-2"
        >
          <div
            data-cv-sec-head="true"
            className="mx-auto w-fit px-3.5 py-0.5 rounded-full border border-white text-white text-[8.5px] font-bold relative z-10 -mb-2.5"
            style={{ backgroundColor: accent }}
          >
            {withContinuationTitle(labelMap[key], slice.isContinuation)} ↘
          </div>
          <div
            className="bg-[#FCFCE0] rounded-[16px] px-3 pt-3.5 pb-2 text-[7.5px] leading-snug space-y-1.5"
            style={{ color: accent }}
          >
            {key === 'education' &&
              (items as typeof doc.education).map((edu, idx) => (
                <div key={edu.id} data-cv-item={idx}>
                  <div className="font-extrabold">
                    • {edu.degree} — {edu.year}
                  </div>
                  <div className="opacity-85 pl-2">{edu.school}</div>
                </div>
              ))}
            {key === 'certifications' &&
              (items as typeof doc.certifications).map((c, idx) => (
                <div key={c.id} data-cv-item={idx}>
                  <div className="font-extrabold">• {c.title}</div>
                  <div className="opacity-85 pl-2">
                    {c.issuer}
                    {c.year ? ` · ${c.year}` : ''}
                  </div>
                </div>
              ))}
            {key === 'languages' &&
              (items as typeof doc.languages).map((l, idx) => (
                <div key={l.id} data-cv-item={idx} className="flex justify-between gap-2 font-bold">
                  <span>• {l.name}</span>
                  <span className="opacity-80">{l.level}</span>
                </div>
              ))}
            {key === 'interests' && (
              <div className="flex flex-wrap gap-1">
                {(items as string[]).map((item, idx) => (
                  <span key={idx} data-cv-item={idx} className="font-semibold">
                    • {item}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      );
    };

    const renderCobaltMainSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const items = sliceItemsForPage(summaryParagraphs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderCobaltPill(withContinuationTitle('À propos', slice.isContinuation))}
              <div className="space-y-1">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-[#1E293B]"
                  >
                    {para}
                  </p>
                ))}
              </div>
            </section>
          );
        }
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
          const raw =
            key === 'experiences'
              ? doc.experiences.map((e) => ({
                  id: e.id,
                  head: `${e.company}${e.period ? ` · ${e.period}` : ''}`,
                  role: e.role,
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.map((e) => ({
                    id: e.id,
                    head: `${e.company}${e.period ? ` · ${e.period}` : ''}`,
                    role: e.role,
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.map((p) => ({
                      id: p.id,
                      head: `${p.title}${p.period ? ` · ${p.period}` : ''}`,
                      role: p.role,
                      desc: p.description,
                    }))
                  : doc.volunteering.map((v) => ({
                      id: v.id,
                      head: `${v.company}${v.period ? ` · ${v.period}` : ''}`,
                      role: v.role,
                      desc: v.description,
                    }));
          const items = sliceItemsForPage(raw, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderCobaltPill(withContinuationTitle(headingMap[key], slice.isContinuation))}
              <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
                {items.map((item, idx) => (
                  <div key={item.id} data-cv-item={idx}>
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
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderCobaltPill(withContinuationTitle('Réalisations', slice.isContinuation))}
              <ul className="space-y-0.5 text-[7.5px] text-[#1E293B]">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {a}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderCobaltPill(withContinuationTitle('Publications', slice.isContinuation))}
              <ul className="space-y-0.5 text-[7.5px] text-[#1E293B]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {p}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderCobaltPill(withContinuationTitle('Compétences', slice.isContinuation))}
              <div className="flex flex-wrap gap-1.5">
                {items.map((sk, idx) => (
                  <span
                    key={sk.id}
                    data-cv-item={idx}
                    className="px-2.5 py-0.5 rounded-full border text-[7px] font-semibold bg-white/60"
                    style={{ borderColor: accent, color: accent }}
                  >
                    {sk.name}
                  </span>
                ))}
              </div>
            </section>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderCobaltPill(withContinuationTitle('Références', slice.isContinuation))}
              <div className="grid grid-cols-2 gap-2 text-[7.5px] text-[#1E293B]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <div className="font-bold">{r.name}</div>
                    {r.detail && <div className="text-[#475569]">{r.detail}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        className="flex-1 w-full text-[#1E293B] flex"
        style={{ fontFamily, backgroundColor: '#FCFCE0' }}
        data-next-aside-top="24"
        data-next-main-top="54"
        data-bottom-safe="22"
      >
        <aside
          data-cv-col-wrap="aside"
          className="w-[34%] shrink-0 text-white px-3.5 pb-4 pt-5 flex flex-col justify-between relative self-stretch"
          style={{ backgroundColor: accent }}
        >
          <div>
            {isFirstPage && (
              <>
                <div className="w-7 h-7 bg-[#FCFCE0] rounded-br-full -mt-5 -ml-3.5 mb-2" />
                <div className="text-[22px] font-black tracking-tight leading-none text-white">
                  {titleWord}.
                </div>
                <p className="text-[7.5px] text-white/90 mt-1.5 leading-snug">
                  {doc.personal.title}
                  {doc.personal.location ? ` · ${doc.personal.location}` : ''}
                </p>
              </>
            )}
            <div className={`${compact ? 'space-y-2' : 'space-y-2.5'} ${isFirstPage ? 'mt-2.5' : ''}`}>
              {asideSlices.map(renderCobaltAsideCard)}
            </div>
          </div>

          {isFirstPage && (
            <div data-cv-p1-bottom="aside" className="pt-2.5 flex justify-center">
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
          )}
        </aside>

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 px-5 py-4 flex flex-col justify-between bg-[#FCFCE0] self-stretch"
        >
          <div className="space-y-2">
            {isFirstPage ? (
              <header className="flex items-start justify-between gap-2 pb-1 shrink-0">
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
            ) : (
              <header
                className="pb-2 mb-1 border-b flex items-center justify-between gap-2 shrink-0"
                style={{ borderColor: `${accent}44` }}
              >
                <span className="text-[10.5px] font-black truncate" style={{ color: accent }}>
                  {doc.personal.fullName || 'Nom Prénom'} ↘
                </span>
                <span className="text-[7.5px] font-mono tabular-nums shrink-0" style={{ color: accent }}>
                  Page {pageNum} / {totalPages}
                </span>
              </header>
            )}

            <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
              {mainSlices.map(renderCobaltMainSection)}
            </div>
          </div>

          {isFirstPage && (
            <footer
              data-cv-p1-bottom="main"
              className="pt-2 mt-2 border-t flex flex-col gap-1 shrink-0"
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
          )}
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

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderLimeAsideSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Formation', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[12px] p-2.5 space-y-1.5">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx}>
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
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Compétences', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[12px] p-2.5 space-y-1.5">
                {items.map((sk, idx) => {
                  const pct = Math.min(100, Math.max(35, sk.level * 20));
                  return (
                    <div key={sk.id} data-cv-item={idx} className="space-y-0.5">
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
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Certifications', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[12px] p-2.5 space-y-1 text-[7.5px]">
                {items.map((c, idx) => (
                  <div
                    key={c.id}
                    data-cv-item={idx}
                    className="font-semibold text-[#1F2937]"
                  >
                    • {c.title}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Expertise & Intérêts', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[12px] p-2.5 space-y-1">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    data-cv-item={idx}
                    className="flex items-center gap-1.5 text-[7.5px] font-bold text-[#111827]"
                  >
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
        }
        default:
          return null;
      }
    };

    const renderLimeMainSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const items = sliceItemsForPage(summaryParagraphs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Profil', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 space-y-1">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-[#374151]"
                  >
                    {para}
                  </p>
                ))}
              </div>
            </section>
          );
        }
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
          const raw =
            key === 'experiences'
              ? doc.experiences.map((e) => ({
                  id: e.id,
                  title: e.role,
                  sub: e.company,
                  period: e.period,
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.map((e) => ({
                    id: e.id,
                    title: e.role,
                    sub: e.company,
                    period: e.period,
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.map((p) => ({
                      id: p.id,
                      title: p.title,
                      sub: p.role || 'Projet',
                      period: p.period,
                      desc: p.description,
                    }))
                  : doc.volunteering.map((v) => ({
                      id: v.id,
                      title: v.role,
                      sub: v.company,
                      period: v.period,
                      desc: v.description,
                    }));
          const items = sliceItemsForPage(raw, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle(headingMap[key], slice.isContinuation)}
              </h3>
              <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    data-cv-item={idx}
                    className="bg-[#F0EFEA] rounded-[14px] p-2.5"
                  >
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
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Réalisations', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 space-y-0.5 text-[7.5px] text-[#374151]">
                {items.map((a, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    • {a}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Publications', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 space-y-0.5 text-[7.5px] text-[#374151]">
                {items.map((p, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    • {p}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Langues', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 flex flex-wrap gap-2 text-[7.5px]">
                {items.map((l, idx) => (
                  <span
                    key={l.id}
                    data-cv-item={idx}
                    className="font-bold text-[#111827]"
                  >
                    {l.name}{' '}
                    <span className="font-normal text-[#4B5563]">({l.level})</span>
                  </span>
                ))}
              </div>
            </section>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold text-[#111827] mb-1"
              >
                {withContinuationTitle('Références', slice.isContinuation)}
              </h3>
              <div className="bg-[#F0EFEA] rounded-[14px] p-2.5 grid grid-cols-2 gap-2 text-[7.5px]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <div className="font-bold text-[#111827]">{r.name}</div>
                    {r.detail && <div className="text-[#4B5563]">{r.detail}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        default:
          return null;
      }
    };

    const qrSeed =
      doc.personal.website ||
      doc.personal.linkedin ||
      doc.personal.email ||
      doc.personal.fullName;

    return (
      <div
        className="flex-1 w-full text-[#111827] p-4 flex gap-3.5"
        style={{ fontFamily, backgroundColor: '#FAF9F5' }}
        data-next-aside-top="24"
        data-next-main-top="58"
        data-bottom-safe="32"
      >
        <aside
          data-cv-col-wrap="aside"
          className="w-[34%] shrink-0 flex flex-col justify-start gap-2 self-stretch"
        >
          <div className="space-y-2">
            {isFirstPage && (
              <>
                <div className="relative w-full h-30 flex items-center justify-center">
                  <div className="grid grid-cols-2 gap-0.5 w-26 h-26">
                    <div className="rounded-full" style={{ backgroundColor: accent }} />
                    <div className="rounded-full" style={{ backgroundColor: accent }} />
                    <div className="rounded-full" style={{ backgroundColor: accent }} />
                    <div className="rounded-full" style={{ backgroundColor: accent }} />
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-22 h-26 rounded-xl overflow-hidden shadow-xs grayscale contrast-110">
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
              </>
            )}

            {asideSlices.map(renderLimeAsideSection)}
          </div>
        </aside>

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 flex flex-col justify-start gap-2 self-stretch"
        >
          {isFirstPage ? (
            <header className="grid grid-cols-12 gap-2.5 pb-1 shrink-0">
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
                      {doc.personal.website ||
                        doc.personal.linkedin ||
                        doc.personal.email}
                    </div>
                  </div>
                  <DeterministicQrSvg
                    value={qrSeed}
                    color="#111827"
                    className="w-7 h-7 shrink-0"
                  />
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
          ) : (
            <header className="pb-1.5 mb-1 border-b border-[#D4D4D8] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="px-2 py-0.5 rounded-full text-[7px] font-bold text-[#111827]"
                  style={{ backgroundColor: accent }}
                >
                  {doc.personal.fullName || 'CV'}
                </span>
                <span className="text-[7.5px] text-[#4B5563] truncate">
                  {doc.personal.title}
                </span>
              </div>
              <span className="text-[7.5px] font-mono tabular-nums text-[#4B5563] shrink-0">
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}

          <div
            className={`flex-1 flex flex-col justify-start ${
              ultra ? 'gap-1.5' : tight ? 'gap-2' : 'gap-2.5'
            }`}
          >
            {mainSlices.map(renderLimeMainSection)}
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

    const leftSlices = getPageColumnSlices(props, 'aside', leftCards);
    const rightSlices = getPageColumnSlices(props, 'main', rightCards);
    const bottomSlices = getPageColumnSlices(props, 'bottom', bottomCards);

    const titleBadgeWord =
      (doc.personal.title || 'UI/UX').split(/\s+/)[0] || 'UI/UX';
    const cardCls =
      'bg-white rounded-[15px] p-2.5 border border-[#F1F5F9] shadow-[0_4px_14px_rgba(15,23,42,0.06)]';
    const chipHeaderCls =
      'inline-block rounded-full border border-[#CBD5E1] px-2.5 py-0.5 text-[8px] font-bold text-[#1E293B] mb-1.5';

    const renderConfettiCard = (
      slice: ColumnSectionSlice,
      colName: 'aside' | 'main' | 'bottom'
    ) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle('Formation', slice.isContinuation)}
              </span>
              <div className="space-y-1.5">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx} className="leading-snug">
                    <div className="text-[8px] font-bold" style={{ color: accent }}>
                      {edu.degree}
                    </div>
                    <div className="text-[7px] text-[#475569]">
                      {edu.school} | {edu.year}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle('Compétences', slice.isContinuation)}
              </span>
              <div className="flex flex-wrap gap-1">
                {items.map((sk, idx) => {
                  const bg = ['#EFF6FF', '#F3E8FF', '#ECFCCB', '#FEF9C3'][
                    (slice.startIndex + idx) % 4
                  ];
                  return (
                    <span
                      key={sk.id}
                      data-cv-item={idx}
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
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle('Certifications', slice.isContinuation)}
              </span>
              <div className="space-y-1 text-[7.5px]">
                {items.map((c, idx) => (
                  <div
                    key={c.id}
                    data-cv-item={idx}
                    className="font-semibold text-[#1E293B]"
                  >
                    • {c.title}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle('Langues', slice.isContinuation)}
              </span>
              <div className="flex flex-wrap gap-1.5 text-[7.5px]">
                {items.map((l, idx) => (
                  <span
                    key={l.id}
                    data-cv-item={idx}
                    className="font-semibold text-[#1E293B]"
                  >
                    {l.name}{' '}
                    <span className="text-[#64748B]">({l.level})</span>
                  </span>
                ))}
              </div>
            </section>
          );
        }
        case 'experiences':
        case 'internships':
        case 'volunteering': {
          const headingMap: Record<string, string> = {
            experiences: 'Expérience',
            internships: 'Stages',
            volunteering: 'Bénévolat',
          };
          const raw =
            key === 'experiences'
              ? doc.experiences
              : key === 'internships'
                ? doc.internships
                : doc.volunteering;
          const items = sliceItemsForPage(raw, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle(headingMap[key], slice.isContinuation)}
              </span>
              <div className="space-y-1.5">
                {items.map((item, idx) => (
                  <div key={item.id} data-cv-item={idx} className="leading-snug">
                    <div className="text-[8px] font-bold" style={{ color: accent }}>
                      ▸ {item.role}
                    </div>
                    <div className="text-[7px] text-[#475569] pl-2.5">
                      {item.company} | {item.period}
                    </div>
                    {item.description && (
                      <p className="text-[6.8px] text-[#64748B] pl-2.5 mt-0.5 leading-snug">
                        {item.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle('Réalisations', slice.isContinuation)}
              </span>
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {a}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={`${cardCls} relative`}
            >
              <div
                data-cv-sec-head="true"
                className="flex items-start justify-between gap-2 mb-1"
              >
                <span className={chipHeaderCls}>
                  {withContinuationTitle('Projets', slice.isContinuation)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ECFCCB] text-[#365314] text-[7px] font-bold -rotate-2">
                  {doc.projects.length}+ Projets clés
                </span>
              </div>
              <div className="space-y-1.5">
                {items.map((p, idx) => (
                  <div key={p.id} data-cv-item={idx} className="leading-snug">
                    <div className="text-[8px] font-bold" style={{ color: accent }}>
                      ◆ {p.title}
                    </div>
                    {p.description && (
                      <p className="text-[7px] text-[#475569] pl-3">
                        {p.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle('Publications', slice.isContinuation)}
              </span>
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {p}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle('Intérêts', slice.isContinuation)}
              </span>
              <div className="flex flex-wrap gap-1">
                {items.map((item, idx) => (
                  <span
                    key={idx}
                    data-cv-item={idx}
                    className="px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[7px] text-[#334155]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </section>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col={colName}
              className={cardCls}
            >
              <span data-cv-sec-head="true" className={chipHeaderCls}>
                {withContinuationTitle('Références', slice.isContinuation)}
              </span>
              <div className="grid grid-cols-2 gap-2 text-[7.5px]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <div className="font-bold text-[#1E293B]">{r.name}</div>
                    {r.detail && <div className="text-[#475569]">{r.detail}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        }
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
        className="flex-1 w-full bg-white text-[#1E293B] p-4 flex flex-col justify-between relative"
        style={{ fontFamily }}
        data-next-aside-top="60"
        data-next-main-top="60"
        data-next-bottom-top="60"
        data-bottom-safe="32"
      >
        {isFirstPage ? (
          <>
            <svg
              viewBox="0 0 120 50"
              className="w-20 h-9 absolute top-3 right-4 pointer-events-none opacity-80"
              fill="none"
            >
              <circle cx="15" cy="14" r="3" fill="#F43F5E" />
              <rect
                x="42"
                y="8"
                width="6"
                height="6"
                rx="1.5"
                fill="#A855F7"
                transform="rotate(18 42 8)"
              />
              <path
                d="M78 24C84 16 92 28 98 18"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="108" cy="36" r="2.5" fill="#10B981" />
            </svg>

            <header className="flex items-center gap-3.5 pb-2 relative z-10 shrink-0">
              <div className="relative shrink-0">
                <div className="w-20 h-22 rounded-[16px] overflow-hidden shadow-[0_6px_16px_rgba(15,23,42,0.12)] border border-[#E2E8F0]">
                  {renderAvatarImage('w-full h-full text-xl', accent, '#FFFFFF')}
                </div>
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#111827] text-white text-[8px] font-bold flex items-center justify-center shadow-xs">
                  CV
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
          </>
        ) : (
          <header className="pb-2 mb-1 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-full bg-[#E9D5FF] text-[#581C87] text-[7px] font-bold">
                CV
              </span>
              <span className="text-[10.5px] font-extrabold text-[#111827] truncate">
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
            </div>
            <span className="text-[7.5px] font-mono tabular-nums text-[#64748B] shrink-0">
              Page {pageNum} / {totalPages}
            </span>
          </header>
        )}

        <div className={`flex-1 flex flex-col justify-start ${compact ? 'gap-2' : 'gap-2.5'}`}>
          {isFirstPage && (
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
                      <MapPin
                        size={8.5}
                        className="shrink-0"
                        style={{ color: accent }}
                      />
                      <span className="truncate">{doc.personal.location}</span>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {(leftSlices.length > 0 || rightSlices.length > 0) && (
            <div className="grid grid-cols-12 gap-2.5 items-start">
              <div data-cv-col-wrap="aside" className="col-span-6 space-y-2">
                {leftSlices.map((s) => renderConfettiCard(s, 'aside'))}
              </div>
              <div data-cv-col-wrap="main" className="col-span-6 space-y-2">
                {rightSlices.map((s) => renderConfettiCard(s, 'main'))}
              </div>
            </div>
          )}

          {bottomSlices.length > 0 && (
            <div className="space-y-2">
              {bottomSlices.map((s) => renderConfettiCard(s, 'bottom'))}
            </div>
          )}
        </div>

        <footer
          data-cv-repeat-bottom="true"
          className="pt-2 flex items-center justify-center gap-3 shrink-0"
        >
          {isLastPage ? (
            dockTiles.map((tile) => (
              <span
                key={tile.label}
                className="w-5 h-5 rounded-[6px] text-white text-[7px] font-extrabold flex items-center justify-center shadow-xs"
                style={{ backgroundColor: tile.bg }}
              >
                {tile.label}
              </span>
            ))
          ) : (
            <span className="px-3 py-0.5 rounded-full bg-[#F1F5F9] text-[7px] font-mono text-[#64748B]">
              Suite à la page {pageNum + 1} →
            </span>
          )}
        </footer>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 11 : PERIWINKLE DARK (Charbon #222325 & Pervenche Organique #9EAFF9)
     ============================================================================ */
  if (template.layout === 'periwinkle-dark') {
    const darkAsideOrder = filterOrderedKeys(activeSections, [
      'skills',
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

    const asideSlices = getPageColumnSlices(props, 'aside', darkAsideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', periwinkleMainOrder);

    const renderPeriwinkleSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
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
          const raw =
            key === 'experiences'
              ? doc.experiences.map((e) => ({
                  id: e.id,
                  title: e.role,
                  sub: `${e.company}${e.period ? ` (${e.period})` : ''}`,
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.map((e) => ({
                    id: e.id,
                    title: e.role,
                    sub: `${e.company}${e.period ? ` (${e.period})` : ''}`,
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.map((p) => ({
                      id: p.id,
                      title: p.title,
                      sub: `${p.role || 'Projet'}${p.period ? ` (${p.period})` : ''}`,
                      desc: p.description,
                    }))
                  : doc.volunteering.map((v) => ({
                      id: v.id,
                      title: v.role,
                      sub: `${v.company}${v.period ? ` (${v.period})` : ''}`,
                      desc: v.description,
                    }));
          const items = sliceItemsForPage(raw, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1.5 w-fit"
              >
                {withContinuationTitle(headingMap[key], slice.isContinuation)}
              </h3>
              <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
                {items.map((item, idx) => (
                  <div key={item.id} data-cv-item={idx}>
                    <div className="text-[8.5px] font-extrabold text-[#18181B]">
                      {item.title}
                    </div>
                    <div className="text-[7.5px] italic font-medium text-[#27272A]">
                      {item.sub}
                    </div>
                    {item.desc && (
                      <p className="mt-0.5 text-[7px] leading-snug text-[#18181B]/90">
                        {item.desc}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1.5 w-fit"
              >
                {withContinuationTitle('Formation', slice.isContinuation)}
              </h3>
              <div className="space-y-1.5">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx}>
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
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1 w-fit"
              >
                {withContinuationTitle('Certifications', slice.isContinuation)}
              </h3>
              <div className="space-y-0.5 text-[7.5px] text-[#18181B]">
                {items.map((c, idx) => (
                  <div key={c.id} data-cv-item={idx}>
                    • <span className="font-bold">{c.title}</span> ({c.issuer})
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1 w-fit"
              >
                {withContinuationTitle('Réalisations', slice.isContinuation)}
              </h3>
              <ul className="space-y-0.5 text-[7.5px] text-[#18181B]">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {a}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-black uppercase tracking-tight text-[#18181B] border-b border-[#18181B]/25 pb-0.5 mb-1 w-fit"
              >
                {withContinuationTitle('Publications', slice.isContinuation)}
              </h3>
              <ul className="space-y-0.5 text-[7.5px] text-[#18181B]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {p}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        default:
          return null;
      }
    };

    const renderPeriwinkleDarkAsideSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <div
                data-cv-sec-head="true"
                className="flex items-center justify-between mb-1.5"
              >
                <h3 className="text-[11px] font-black uppercase tracking-tight text-white border-b border-white/50 pb-0.5">
                  {withContinuationTitle('Compétences', slice.isContinuation)}
                </h3>
                <span className="text-white text-[10px]">✦</span>
              </div>
              <div className="space-y-1">
                {items.map((sk, idx) => (
                  <div
                    key={sk.id}
                    data-cv-item={idx}
                    className="w-full rounded-full border border-white/80 py-1 px-2 text-center text-[7px] font-medium text-white truncate"
                  >
                    {sk.name}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h4
                data-cv-sec-head="true"
                className="text-[9px] font-black uppercase text-white/90 mb-1"
              >
                {withContinuationTitle('Langues', slice.isContinuation)}
              </h4>
              <div className="space-y-0.5 text-[7px] text-white/80">
                {items.map((l, idx) => (
                  <div key={l.id} data-cv-item={idx} className="flex justify-between">
                    <span>{l.name}</span>
                    <span>{l.level}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h4
                data-cv-sec-head="true"
                className="text-[9px] font-black uppercase text-white/90 mb-1"
              >
                {withContinuationTitle('Intérêts', slice.isContinuation)}
              </h4>
              <div className="flex flex-wrap gap-1 text-[7px] text-white/80">
                {items.map((item, idx) => (
                  <span key={idx} data-cv-item={idx}>
                    {idx > 0 ? '· ' : ''}
                    {item}
                  </span>
                ))}
              </div>
            </section>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h4
                data-cv-sec-head="true"
                className="text-[9px] font-black uppercase text-white/90 mb-1"
              >
                {withContinuationTitle('Références', slice.isContinuation)}
              </h4>
              <div className="space-y-1">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx} className="text-[7px] text-white/80">
                    <span className="font-bold text-white">{r.name}</span>
                    {r.detail && <div>{r.detail}</div>}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        className="flex-1 w-full bg-[#222325] text-white p-4 flex flex-col justify-between relative"
        style={{ fontFamily }}
        data-next-aside-top="66"
        data-next-main-top="76"
        data-bottom-safe="24"
      >
        {isFirstPage ? (
          <div className="flex items-start justify-between gap-3 shrink-0 relative z-10">
            <div className="flex-1 min-w-0 space-y-2.5">
              <div className="inline-flex items-center gap-2.5 bg-[#F4F4F0] text-[#18181B] rounded-full pl-1.5 pr-4 py-1 text-[7.5px] font-semibold max-w-full">
                <span
                  className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-[#18181B] font-black text-[9px]"
                  style={{ backgroundColor: accent }}
                >
                  •
                </span>
                <span className="truncate">
                  {[doc.personal.phone, doc.personal.email]
                    .filter(Boolean)
                    .join('   ')}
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

            <div
              className={`${compact ? 'w-26 h-26' : 'w-30 h-30'} rounded-[26px] rounded-br-none bg-[#F4F4F0] p-2 shrink-0 shadow-md`}
            >
              <div className="w-full h-full rounded-full overflow-hidden grayscale contrast-115">
                {renderAvatarImage('w-full h-full text-2xl', '#222325', '#FFFFFF')}
              </div>
            </div>
          </div>
        ) : (
          <header className="pb-2 border-b border-white/15 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: accent }}
              />
              <span className="text-[10.5px] font-black uppercase tracking-tight text-white truncate">
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[7.5px] uppercase tracking-[0.12em] text-white/65 truncate">
                · {doc.personal.title}
              </span>
            </div>
            <span className="text-[7.5px] font-mono tabular-nums text-white/75 shrink-0">
              Page {pageNum} / {totalPages}
            </span>
          </header>
        )}

        <div className="flex-1 flex gap-3 mt-3 min-h-0">
          <div
            data-cv-col-wrap="main"
            className="flex-1 min-w-0 rounded-[28px] p-4 flex flex-col justify-start text-[#18181B] self-stretch"
            style={{ backgroundColor: accent }}
          >
            {isFirstPage && (
              <header className="mb-2.5 text-right shrink-0">
                <h1 className="text-[20px] font-black uppercase tracking-tight leading-none text-[#18181B]">
                  {doc.personal.fullName || 'Nom Prénom'}
                </h1>
                <p className="text-[9.5px] italic font-medium uppercase tracking-[0.18em] text-[#18181B]/90 mt-1">
                  {doc.personal.title}
                </p>
              </header>
            )}

            <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
              {mainSlices.map(renderPeriwinkleSection)}
            </div>
          </div>

          <aside
            data-cv-col-wrap="aside"
            className="w-[31%] shrink-0 bg-[#222325] text-white rounded-tl-[26px] pl-1 pt-2 flex flex-col justify-start gap-2.5 self-stretch"
          >
            {asideSlices.map(renderPeriwinkleDarkAsideSection)}
          </aside>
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

    const leftSlices = getPageColumnSlices(props, 'main', leftOrder);
    const rightSlices = getPageColumnSlices(props, 'aside', rightOrder);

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
      slice: ColumnSectionSlice,
      title: string,
      items: { id: string; role: string; org: string; period?: string; desc?: string }[]
    ) => {
      if (items.length === 0) return null;
      return (
        <section
          key={`${slice.id}-${slice.startIndex}`}
          data-cv-sec={slice.id}
          data-cv-col="main"
        >
          <h3
            data-cv-sec-head="true"
            className="text-[10.5px] font-extrabold mb-1.5"
            style={{ color: accent }}
          >
            {withContinuationTitle(title, slice.isContinuation)}
          </h3>
          <div
            className={`border-l border-dashed pl-3 ${compact ? 'space-y-1.5' : 'space-y-2'}`}
            style={{ borderColor: '#B89B78' }}
          >
            {items.map((item, idx) => (
              <div key={item.id} data-cv-item={idx} className="leading-snug">
                <div className="text-[8.5px] font-extrabold text-[#1F2937]">
                  {item.role}
                </div>
                <div className="text-[7.5px] text-[#374151]">{item.org}</div>
                {item.period && (
                  <div className="text-[7px] text-[#6B7280] font-mono tabular-nums">
                    {item.period}
                  </div>
                )}
                {item.desc && (
                  <p className="text-[7px] text-[#4B5563] mt-0.5 leading-snug">
                    {item.desc}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    };

    const renderAmberLeftSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'experiences': {
          const items = sliceItemsForPage(doc.experiences, slice).map((e) => ({
            id: e.id,
            role: e.role,
            org: e.company,
            period: e.period,
            desc: e.description,
          }));
          return renderAmberTimelineSection(slice, 'Expérience professionnelle', items);
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            role: e.role,
            org: e.company,
            period: e.period,
            desc: e.description,
          }));
          return renderAmberTimelineSection(slice, 'Stages', items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            role: p.title,
            org: p.role || 'Projet',
            period: p.period,
            desc: p.description,
          }));
          return renderAmberTimelineSection(slice, 'Projets', items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            role: v.role,
            org: v.company,
            period: v.period,
            desc: v.description,
          }));
          return renderAmberTimelineSection(slice, 'Bénévolat', items);
        }
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold mb-1"
                style={{ color: accent }}
              >
                {withContinuationTitle('Formation', slice.isContinuation)}
              </h3>
              <div className="space-y-1.5">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx} className="leading-snug">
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
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold mb-1"
                style={{ color: accent }}
              >
                {withContinuationTitle('Publications', slice.isContinuation)}
              </h3>
              <ul className="space-y-0.5 text-[7.5px] text-[#374151]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {p}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        default:
          return null;
      }
    };

    const renderAmberRightSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 w-fit"
                style={{ color: accent }}
              >
                {withContinuationTitle('Compétences', slice.isContinuation)}
              </h3>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                {items.map((sk, idx) => (
                  <div
                    key={sk.id}
                    data-cv-item={idx}
                    className="flex items-center gap-1.5 text-[7.5px] font-semibold text-[#1F2937]"
                  >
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
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 w-fit"
                style={{ color: accent }}
              >
                {withContinuationTitle('Certifications', slice.isContinuation)}
              </h3>
              <div className="space-y-1 text-[7.5px] text-[#374151]">
                {items.map((c, idx) => (
                  <div key={c.id} data-cv-item={idx} className="flex items-start gap-1.5">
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
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 w-fit"
                style={{ color: accent }}
              >
                {withContinuationTitle('Distinctions', slice.isContinuation)}
              </h3>
              <div className="space-y-1 text-[7px] leading-snug text-[#374151]">
                {items.map((a, idx) => (
                  <div key={idx} data-cv-item={idx} className="flex items-start gap-1.5">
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
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1.5 w-fit"
                style={{ color: accent }}
              >
                {withContinuationTitle('Langues', slice.isContinuation)}
              </h3>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[7.5px]">
                {items.map((l, idx) => (
                  <div key={l.id} data-cv-item={idx} className="font-semibold text-[#1F2937]">
                    {l.name}{' '}
                    <span className="font-normal text-[#6B7280]">({l.level})</span>
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1 w-fit"
                style={{ color: accent }}
              >
                {withContinuationTitle('Intérêts', slice.isContinuation)}
              </h3>
              <div className="flex flex-wrap gap-1 text-[7.5px] text-[#374151]">
                {items.map((item, idx) => (
                  <span key={idx} data-cv-item={idx}>
                    {idx > 0 ? '· ' : ''}
                    {item}
                  </span>
                ))}
              </div>
            </section>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1 w-fit"
                style={{ color: accent }}
              >
                {withContinuationTitle('Références', slice.isContinuation)}
              </h3>
              <div className="space-y-1 text-[7.5px]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <span className="font-bold text-[#1F2937]">{r.name}</span>
                    {r.detail && (
                      <span className="text-[#4B5563]"> · {r.detail}</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        className="flex-1 w-full text-[#1F293B] p-4 flex flex-col justify-between gap-2.5"
        style={{ fontFamily, backgroundColor: '#FDF5E6' }}
        data-next-aside-top="66"
        data-next-main-top="78"
        data-bottom-safe="22"
      >
        {isFirstPage ? (
          <header
            className="grid grid-cols-12 gap-3 rounded-[20px] p-3 shrink-0"
            style={haloCardStyle}
          >
            <div className="col-span-8 flex flex-col justify-center">
              <div className="flex flex-wrap gap-1 mb-1">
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
                <p className="text-[7.5px] leading-relaxed text-[#374151] mt-1">
                  {doc.personal.summary}
                </p>
              )}
            </div>

            <div className="col-span-4 flex justify-end">
              <div
                className="w-full h-26 rounded-[16px] overflow-hidden shadow-xs"
                style={{
                  background: `linear-gradient(180deg, ${accent} 0%, #9A540B 100%)`,
                }}
              >
                {renderAvatarImage('w-full h-full text-2xl', accent, '#FFFFFF')}
              </div>
            </div>
          </header>
        ) : (
          <header
            className="rounded-[14px] px-4 py-2 flex items-center justify-between gap-2 shrink-0"
            style={haloCardStyle}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-[11px] font-black uppercase tracking-tight truncate"
                style={{ color: accent }}
              >
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[7.5px] font-medium text-[#7C4A15] truncate">
                · {doc.personal.title}
              </span>
            </div>
            <span
              className="text-[7.5px] font-mono tabular-nums shrink-0"
              style={{ color: accent }}
            >
              Page {pageNum} / {totalPages}
            </span>
          </header>
        )}

        <div className="grid grid-cols-12 gap-3 flex-1 min-h-0">
          <div
            data-cv-col-wrap="main"
            className="col-span-7 rounded-[20px] p-3.5 flex flex-col justify-start gap-2 self-stretch"
            style={haloCardStyle}
          >
            {leftSlices.map(renderAmberLeftSection)}
          </div>

          <div
            data-cv-col-wrap="aside"
            className="col-span-5 flex flex-col justify-start gap-2 pt-1 self-stretch"
          >
            {rightSlices.map(renderAmberRightSection)}
          </div>
        </div>

        {isFirstPage && contactChips.length > 0 && (
          <footer
            data-cv-p1-bottom="page"
            className="rounded-[18px] px-4 py-2 text-center shrink-0"
            style={haloCardStyle}
          >
            <div
              className="text-[10px] font-extrabold border-b border-[#F3D1A4] pb-0.5 mb-1 mx-auto w-fit"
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

  return null;
}
