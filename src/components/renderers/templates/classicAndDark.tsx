import React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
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
import { CVSectionKey } from '../../../types/wemantche';
import {
  CircularRing,
  ColumnSectionSlice,
  filterOrderedKeys,
  getPageColumnSlices,
  parseLanguagePercent,
  sliceItemsForPage,
  splitDescriptionBullets,
  splitSummaryParagraphs,
  TemplateRenderProps,
  withContinuationTitle,
} from '../cvShared';

export function renderClassicAndDarkTemplate(
  props: TemplateRenderProps
): React.ReactNode | null {
  const {
    doc,
    template,
    accent,
    fontFamily,
    firstName,
    lastName,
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
  const pageNum = pageSlice ? pageSlice.pageIndex + 1 : 1;
  const totalPages = pageSlice ? pageSlice.totalPages : 1;

  const summaryParagraphs = splitSummaryParagraphs(doc.personal.summary);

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

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderGoldBadge = (title: string) => (
      <span
        className="inline-block px-3.5 py-0.5 rounded-r-full rounded-tl-md text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#111216]"
        style={{ backgroundColor: accent }}
      >
        {title}
      </span>
    );

    const renderMathewAsideSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (items.length === 0) return null;
          return (
            <section key={`${key}-${slice.startIndex}`} data-cv-sec={key} data-cv-col="aside">
              <div className="px-4 mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('Formation', slice.isContinuation))}
              </div>
              <div className={`px-4 ${compact ? 'space-y-1.5' : 'space-y-2'}`}>
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx} className="leading-snug">
                    <div className="text-[8.5px] font-extrabold uppercase text-white">
                      {edu.degree}
                    </div>
                    <div className="text-[7.5px] text-white/80">{edu.school}</div>
                    <div className="text-[7.5px] font-mono text-white/65 tabular-nums">
                      {edu.year}
                    </div>
                    {edu.details && (
                      <div className="text-[7px] text-white/70 mt-0.5">{edu.details}</div>
                    )}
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
            <section key={`${key}-${slice.startIndex}`} data-cv-sec={key} data-cv-col="aside">
              <div className="px-4 mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('Langues', slice.isContinuation))}
              </div>
              <div className="px-4 space-y-1">
                {items.map((l, idx) => (
                  <div
                    key={l.id}
                    data-cv-item={idx}
                    className="flex items-center justify-between gap-2 text-[8px]"
                  >
                    <span className="font-bold text-white truncate">{l.name}</span>
                    <span className="text-white/70 shrink-0">{l.level}</span>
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
            <section key={`${key}-${slice.startIndex}`} data-cv-sec={key} data-cv-col="aside">
              <div className="px-4 mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('Certifications', slice.isContinuation))}
              </div>
              <div className="px-4 space-y-1.5">
                {items.map((c, idx) => (
                  <div key={c.id} data-cv-item={idx} className="leading-snug">
                    <div className="text-[8px] font-bold text-white">{c.title}</div>
                    <div className="text-[7.5px] text-white/70">
                      {c.issuer}
                      {c.year ? ` · ${c.year}` : ''}
                    </div>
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
            <section key={`${key}-${slice.startIndex}`} data-cv-sec={key} data-cv-col="aside">
              <div className="px-4 mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('Intérêts', slice.isContinuation))}
              </div>
              <div className="px-4 flex flex-wrap gap-1.5">
                {items.map((item, idx) => (
                  <span
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] px-2 py-0.5 rounded bg-white/10 text-white/90"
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
            <section key={`${key}-${slice.startIndex}`} data-cv-sec={key} data-cv-col="aside">
              <div className="px-4 mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('Références', slice.isContinuation))}
              </div>
              <div className="px-4 space-y-1.5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx} className="leading-snug">
                    <div className="text-[8.5px] font-bold text-white">{r.name}</div>
                    {r.detail && <div className="text-[7.5px] text-white/80">{r.detail}</div>}
                    {r.meta && <div className="text-[7px] text-white/65">{r.meta}</div>}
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

    const renderMathewExperienceRows = (
      slice: ColumnSectionSlice,
      title: string,
      items: {
        id: string;
        period?: string;
        heading: string;
        sub?: string;
        desc?: string;
      }[]
    ) => {
      if (items.length === 0) return null;
      return (
        <section
          key={`${slice.id}-${slice.startIndex}`}
          data-cv-sec={slice.id}
          data-cv-col="main"
        >
          <div className={compact ? 'mb-1.5' : 'mb-2'} data-cv-sec-head="true">
            {renderGoldBadge(withContinuationTitle(title, slice.isContinuation))}
          </div>
          <div className={ultra ? 'space-y-1.5' : tight ? 'space-y-2' : 'space-y-2.5'}>
            {items.map((item, idx) => (
              <div
                key={item.id}
                data-cv-item={idx}
                className="grid grid-cols-12 gap-2 items-start"
              >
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
    };

    const renderMathewMainSection = (slice: ColumnSectionSlice) => {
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
              <div className="mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('À propos', slice.isContinuation))}
              </div>
              <div className="space-y-1.5">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[8px] leading-relaxed text-[#4B5563]"
                  >
                    {para}
                  </p>
                ))}
              </div>
            </section>
          );
        }
        case 'experiences': {
          const items = sliceItemsForPage(doc.experiences, slice).map((e) => ({
            id: e.id,
            period: e.period,
            heading: e.role,
            sub: `${e.company}${e.location ? ` / ${e.location}` : ''}`,
            desc: e.description,
          }));
          return renderMathewExperienceRows(slice, 'Expérience professionnelle', items);
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            period: e.period,
            heading: e.role,
            sub: `${e.company}${e.location ? ` / ${e.location}` : ''}`,
            desc: e.description,
          }));
          return renderMathewExperienceRows(slice, 'Stages', items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            period: p.period,
            heading: p.title,
            sub: p.role,
            desc: p.description,
          }));
          return renderMathewExperienceRows(slice, 'Projets', items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            period: v.period,
            heading: v.role,
            sub: `${v.company}${v.location ? ` / ${v.location}` : ''}`,
            desc: v.description,
          }));
          return renderMathewExperienceRows(slice, 'Bénévolat', items);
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
              <div className="mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('Réalisations', slice.isContinuation))}
              </div>
              <ul className="space-y-1 text-[8px] text-[#374151] pl-3">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={idx} className="flex items-start gap-1.5">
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
              <div className="mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('Publications', slice.isContinuation))}
              </div>
              <ul className="space-y-1 text-[8px] text-[#374151] pl-3">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={idx} className="flex items-start gap-1.5">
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
              <div className="mb-1.5" data-cv-sec-head="true">
                {renderGoldBadge(withContinuationTitle('Compétences', slice.isContinuation))}
              </div>
              <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 pl-4">
                {items.map((sk, idx) => {
                  const pct = Math.min(100, Math.max(30, sk.level * 20));
                  return (
                    <div key={sk.id} data-cv-item={idx} className="space-y-1">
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
        }
        default:
          return null;
      }
    };

    return (
      <div
        className="flex-1 w-full bg-white text-[#1E1F24] flex"
        style={{ fontFamily }}
        data-next-aside-top="26"
        data-next-main-top="62"
        data-bottom-safe="22"
      >
        <aside
          data-cv-col-wrap="aside"
          className="w-[36%] shrink-0 bg-white flex flex-col self-stretch"
        >
          {isFirstPage ? (
            <>
              <div
                className={`relative ${compact ? 'h-[146px]' : 'h-[164px]'} w-full overflow-hidden rounded-br-[88px] bg-[#111216] shrink-0`}
                style={{ boxShadow: '0 4px 0 #FFFFFF' }}
              >
                {renderAvatarImage(
                  'w-full h-full grayscale contrast-110 text-3xl',
                  '#16171C',
                  '#FFFFFF'
                )}
              </div>
              <div className="h-2.5 bg-white shrink-0" />
            </>
          ) : null}

          <div
            className={`flex-1 bg-[#1E1F24] text-white ${
              isFirstPage ? 'rounded-tr-[76px] pt-5' : 'pt-6'
            } pb-5 flex flex-col justify-between`}
          >
            <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
              {asideSlices.map(renderMathewAsideSection)}
            </div>

            {isFirstPage && contactRows.length > 0 && (
              <div data-cv-p1-bottom="aside" className="space-y-1.5 pt-3">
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

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 bg-white relative px-5 pb-5 flex flex-col"
        >
          {isFirstPage ? (
            <header className={`${compact ? 'pt-4 pb-3' : 'pt-5 pb-4'} shrink-0`}>
              <div className="pl-3">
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
          ) : (
            <header className="pt-5 pb-3 mb-2.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex items-center gap-2">
                <span
                  className="w-2 h-4 rounded-full shrink-0"
                  style={{ backgroundColor: accent }}
                />
                <span className="text-[10px] font-extrabold uppercase tracking-tight text-[#111216] truncate">
                  {doc.personal.fullName || 'Nom Prénom'}
                </span>
                <span className="text-[7.5px] uppercase tracking-[0.12em] text-[#6B7280] truncate">
                  · {doc.personal.title}
                </span>
              </div>
              <span className="text-[7.5px] font-mono tabular-nums text-[#6B7280] shrink-0">
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}

          <div
            className={`flex-1 flex flex-col justify-start ${
              ultra ? 'space-y-2' : tight ? 'space-y-2.5' : 'space-y-3.5'
            }`}
          >
            {mainSlices.map(renderMathewMainSection)}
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

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderNavyAsideSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const items = sliceItemsForPage(summaryParagraphs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold tracking-tight text-white mb-1"
              >
                {withContinuationTitle('À propos', slice.isContinuation)}
              </h3>
              <div className="space-y-1">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-white/90"
                  >
                    {para}
                  </p>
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
                className="text-[10.5px] font-extrabold tracking-tight text-white mb-1"
              >
                {withContinuationTitle('Compétences', slice.isContinuation)}
              </h3>
              <ul className="space-y-1 text-[7.5px] text-white/90">
                {items.map((sk, idx) => (
                  <li key={sk.id} data-cv-item={idx} className="flex items-start gap-1.5">
                    <span className="text-white/75">•</span>
                    <span>{sk.name}</span>
                  </li>
                ))}
              </ul>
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
                className="text-[10.5px] font-extrabold tracking-tight text-white mb-1"
              >
                {withContinuationTitle('Certifications', slice.isContinuation)}
              </h3>
              <ul className="space-y-1 text-[7.5px] text-white/90">
                {items.map((c, idx) => (
                  <li key={c.id} data-cv-item={idx} className="leading-snug">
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
                className="text-[10.5px] font-extrabold tracking-tight text-white mb-1"
              >
                {withContinuationTitle('Intérêts', slice.isContinuation)}
              </h3>
              <div className="flex flex-wrap gap-1">
                {items.map((item, idx) => (
                  <span
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7px] px-1.5 py-0.5 rounded bg-white/15 text-white/95"
                  >
                    {item}
                  </span>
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
              className="pt-1"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold tracking-tight text-white mb-2"
              >
                {withContinuationTitle('Langues', slice.isContinuation)}
              </h3>
              <div className="grid grid-cols-3 gap-x-1.5 gap-y-2">
                {items.map((lang, idx) => (
                  <div key={lang.id} data-cv-item={idx}>
                    <CircularRing
                      percent={parseLanguagePercent(lang.level, slice.startIndex + idx)}
                      label={lang.name}
                      strokeColor="#FFFFFF"
                      trackColor="rgba(255,255,255,0.22)"
                      textColor="#FFFFFF"
                      labelColor="#FFFFFF"
                      labelTop
                    />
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

    const renderNavyPill = (label: string) => (
      <div
        data-cv-sec-head="true"
        className={`rounded-l-full border border-r-0 px-3.5 py-0.5 ${compact ? 'mb-1.5' : 'mb-2'} text-[10.5px] font-extrabold tracking-tight`}
        style={{ borderColor: '#CBD5E1', color: accent }}
      >
        {label}
      </div>
    );

    const renderNavyTimedBlock = (
      slice: ColumnSectionSlice,
      title: string,
      entries: {
        id: string;
        title: string;
        subtitle: string;
        period?: string;
        desc?: string;
      }[]
    ) => {
      if (entries.length === 0) return null;
      return (
        <section
          key={`${slice.id}-${slice.startIndex}`}
          data-cv-sec={slice.id}
          data-cv-col="main"
        >
          {renderNavyPill(withContinuationTitle(title, slice.isContinuation))}
          <div className={`${compact ? 'space-y-1.5' : 'space-y-2'} pr-5`}>
            {entries.map((entry, idx) => {
              const bullets = entry.desc ? splitDescriptionBullets(entry.desc) : [];
              return (
                <div key={entry.id} data-cv-item={idx}>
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
                      {bullets.map((b, bi) => (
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
    };

    const renderNavyMainSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'experiences': {
          const items = sliceItemsForPage(doc.experiences, slice).map((e) => ({
            id: e.id,
            title: e.role,
            subtitle: e.company,
            period: e.period,
            desc: e.description,
          }));
          return renderNavyTimedBlock(slice, 'Expérience', items);
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            title: e.role,
            subtitle: e.company,
            period: e.period,
            desc: e.description,
          }));
          return renderNavyTimedBlock(slice, 'Stages', items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            title: p.title,
            subtitle: p.role || 'Projet clé',
            period: p.period,
            desc: p.description,
          }));
          return renderNavyTimedBlock(slice, 'Projets', items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            title: v.role,
            subtitle: v.company,
            period: v.period,
            desc: v.description,
          }));
          return renderNavyTimedBlock(slice, 'Bénévolat', items);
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
              {renderNavyPill(withContinuationTitle('Formation', slice.isContinuation))}
              <div className="space-y-1.5 pr-5">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[9px] font-extrabold text-[#111827]">
                        {edu.school}
                      </span>
                      <span className="text-[7.5px] font-bold font-mono tabular-nums text-[#1F2937] shrink-0">
                        {edu.year}
                      </span>
                    </div>
                    <div className="text-[8px] text-[#374151]">{edu.degree}</div>
                    {edu.details && (
                      <div className="text-[7px] text-[#4B5563] mt-0.5">{edu.details}</div>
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
              {renderNavyPill(withContinuationTitle('Réalisations', slice.isContinuation))}
              <ul className="space-y-1 pr-5 text-[7.5px] text-[#374151]">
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
            >
              {renderNavyPill(withContinuationTitle('Publications', slice.isContinuation))}
              <ul className="space-y-1 pr-5 text-[7.5px] text-[#374151]">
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
            >
              {renderNavyPill(withContinuationTitle('Références', slice.isContinuation))}
              <div className="grid grid-cols-2 gap-3 pr-5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx} className="leading-snug">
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
        }
        default:
          return null;
      }
    };

    const contactMarkup = isFirstPage && contactRows.length > 0 && (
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
    );

    const profileSlice = asideSlices.find((s) => s.id === 'profile');
    const otherAsideSlices = asideSlices.filter((s) => s.id !== 'profile');

    return (
      <div
        className="flex-1 w-full bg-white text-[#1F2937] flex flex-col"
        style={{ fontFamily }}
        data-next-aside-top="66"
        data-next-main-top="54"
        data-bottom-safe="22"
      >
        {isFirstPage ? (
          <div className="grid grid-cols-12 items-start px-5 pt-0 pb-2 shrink-0">
            <div className="col-span-7 pt-5 pr-2">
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
                className={`${compact ? 'w-32 h-36' : 'w-36 h-40'} rounded-b-full flex items-end justify-center pb-3 pt-4 px-3`}
                style={{ backgroundColor: accent }}
              >
                <div className="w-28 h-28 rounded-full overflow-hidden border-[3px] border-white bg-white/10">
                  {renderAvatarImage('w-full h-full text-2xl', '#243E63', '#FFFFFF')}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <header className="px-5 pt-4 pb-2.5 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0 flex items-baseline gap-2">
              <span
                className="text-[12px] font-extrabold uppercase tracking-tight truncate"
                style={{ color: accent }}
              >
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[8px] font-medium text-[#475569] truncate">
                · {doc.personal.title}
              </span>
            </div>
            <span className="text-[7.5px] font-mono tabular-nums text-[#64748B] shrink-0">
              Page {pageNum} / {totalPages}
            </span>
          </header>
        )}

        <div className="flex-1 flex gap-4 pl-5 pr-0 min-h-0">
          <aside
            data-cv-col-wrap="aside"
            className={`w-[38%] shrink-0 text-white ${
              isFirstPage ? 'rounded-t-[110px] pt-9' : 'rounded-t-[28px] pt-5'
            } pb-5 px-4 flex flex-col justify-start self-stretch`}
            style={{ backgroundColor: accent }}
          >
            <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
              {profileSlice && renderNavyAsideSection(profileSlice)}
              {contactMarkup}
              {otherAsideSlices.map(renderNavyAsideSection)}
            </div>
          </aside>

          <div
            data-cv-col-wrap="main"
            className={`flex-1 min-w-0 pb-5 pt-2 flex flex-col justify-start ${
              ultra ? 'space-y-2' : tight ? 'space-y-2.5' : 'space-y-3'
            }`}
          >
            {mainSlices.map(renderNavyMainSection)}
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

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderJonAsideSection = (slice: ColumnSectionSlice) => {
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
              className="pt-2 border-t border-[#94A3B8]/60"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                {withContinuationTitle('Formation', slice.isContinuation)}
              </h3>
              <div className="space-y-1.5">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx} className="leading-snug">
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
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className="pt-2 border-t border-[#94A3B8]/60"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                {withContinuationTitle('Compétences', slice.isContinuation)}
              </h3>
              <ul className="space-y-1 text-[8px] text-[#1E293B]">
                {items.map((sk, idx) => (
                  <li key={sk.id} data-cv-item={idx} className="truncate">
                    {sk.name}
                  </li>
                ))}
              </ul>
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
              className="pt-2 border-t border-[#94A3B8]/60"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                {withContinuationTitle('Langues', slice.isContinuation)}
              </h3>
              <ul className="space-y-1 text-[8px] text-[#1E293B]">
                {items.map((l, idx) => (
                  <li key={l.id} data-cv-item={idx} className="flex justify-between gap-2">
                    <span>{l.name}</span>
                    <span className="text-[#64748B] text-[7.5px]">{l.level}</span>
                  </li>
                ))}
              </ul>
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
              className="pt-2 border-t border-[#94A3B8]/60"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                {withContinuationTitle('Certifications', slice.isContinuation)}
              </h3>
              <div className="space-y-1.5 text-[8px]">
                {items.map((c, idx) => (
                  <div key={c.id} data-cv-item={idx} className="leading-snug">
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
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className="pt-2 border-t border-[#94A3B8]/60"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                {withContinuationTitle('Intérêts', slice.isContinuation)}
              </h3>
              <div className="flex flex-wrap gap-1 text-[8px] text-[#334155]">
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
        default:
          return null;
      }
    };

    const renderJonTimedBlock = (
      slice: ColumnSectionSlice,
      title: string,
      entries: {
        id: string;
        title: string;
        subtitle?: string;
        period?: string;
        desc?: string;
      }[]
    ) => {
      if (entries.length === 0) return null;
      return (
        <section
          key={`${slice.id}-${slice.startIndex}`}
          data-cv-sec={slice.id}
          data-cv-col="main"
          className="pt-2 border-t border-[#94A3B8]/70"
        >
          <h3
            data-cv-sec-head="true"
            className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
            style={{ color: accent }}
          >
            {withContinuationTitle(title, slice.isContinuation)}
          </h3>
          <div className={compact ? 'space-y-1.5' : tight ? 'space-y-2' : 'space-y-2.5'}>
            {entries.map((entry, idx) => {
              const bullets = entry.desc ? splitDescriptionBullets(entry.desc) : [];
              return (
                <div key={entry.id} data-cv-item={idx}>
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
                      {bullets.map((b, bi) => (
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
    };

    const renderJonMainSection = (slice: ColumnSectionSlice) => {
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
              className="pt-2 border-t border-[#94A3B8]/70"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1"
                style={{ color: accent }}
              >
                {withContinuationTitle('Profil', slice.isContinuation)}
              </h3>
              <div className="space-y-1">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[8px] leading-relaxed text-[#334155]"
                  >
                    {para}
                  </p>
                ))}
              </div>
            </section>
          );
        }
        case 'experiences': {
          const items = sliceItemsForPage(doc.experiences, slice).map((e) => ({
            id: e.id,
            title: e.company,
            subtitle: e.role,
            period: e.period,
            desc: e.description,
          }));
          return renderJonTimedBlock(slice, 'Expérience professionnelle', items);
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            title: e.company,
            subtitle: e.role,
            period: e.period,
            desc: e.description,
          }));
          return renderJonTimedBlock(slice, 'Stages', items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            title: p.title,
            subtitle: p.role,
            period: p.period,
            desc: p.description,
          }));
          return renderJonTimedBlock(slice, 'Projets', items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            title: v.company,
            subtitle: v.role,
            period: v.period,
            desc: v.description,
          }));
          return renderJonTimedBlock(slice, 'Bénévolat', items);
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="pt-2 border-t border-[#94A3B8]/70"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                {withContinuationTitle('Réalisations', slice.isContinuation)}
              </h3>
              <ul className="space-y-0.5 text-[8px] text-[#334155]">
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
              className="pt-2 border-t border-[#94A3B8]/70"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                {withContinuationTitle('Publications', slice.isContinuation)}
              </h3>
              <ul className="space-y-0.5 text-[8px] text-[#334155]">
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
              className="pt-2 border-t border-[#94A3B8]/70"
            >
              <h3
                data-cv-sec-head="true"
                className="text-[11px] font-extrabold uppercase tracking-wide mb-1.5"
                style={{ color: accent }}
              >
                {withContinuationTitle('Références', slice.isContinuation)}
              </h3>
              <div className="space-y-1.5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx} className="leading-snug text-[8px]">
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
        }
        default:
          return null;
      }
    };

    return (
      <div
        className="flex-1 w-full relative bg-[#F5F7FA] text-[#1E293B] flex flex-col justify-between"
        style={{ fontFamily }}
        data-next-aside-top="58"
        data-next-main-top="58"
        data-bottom-safe="18"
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

        <div className="relative z-10 flex-1 px-6 pt-5 pb-3 flex flex-col min-h-0">
          {!isFirstPage && (
            <header className="pb-2.5 mb-2 border-b border-[#94A3B8]/60 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex items-baseline gap-2">
                <span
                  className="text-[11px] font-extrabold uppercase tracking-tight truncate"
                  style={{ color: accent }}
                >
                  {doc.personal.fullName || 'Nom Prénom'}
                </span>
                <span className="text-[7.5px] uppercase tracking-[0.12em] text-[#475569] truncate">
                  · {doc.personal.title}
                </span>
              </div>
              <span className="text-[7.5px] font-mono tabular-nums text-[#475569] shrink-0">
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}

          <div className="flex-1 grid grid-cols-12 gap-5 min-h-0">
            <div data-cv-col-wrap="aside" className="col-span-5 flex flex-col justify-start">
              <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
                {isFirstPage && (
                  <>
                    <div className="flex justify-center pt-1">
                      <div
                        className={`${compact ? 'w-24 h-24 p-2' : 'w-28 h-28 p-2.5'} rounded-full shadow-sm`}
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
                  </>
                )}

                {asideSlices.map(renderJonAsideSection)}
              </div>
            </div>

            <div
              data-cv-col-wrap="main"
              className={`col-span-7 flex flex-col justify-start ${isFirstPage ? 'pt-3' : 'pt-0'}`}
            >
              <div className={compact ? 'space-y-2' : tight ? 'space-y-2.5' : 'space-y-3'}>
                {isFirstPage && (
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
                )}

                {mainSlices.map(renderJonMainSection)}
              </div>
            </div>
          </div>
        </div>

        <svg
          aria-hidden="true"
          data-cv-repeat-bottom="true"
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

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderHanifHeader = (
      title: string,
      Icon: React.ComponentType<{ size?: number }>,
      darkSide = false
    ) => (
      <div data-cv-sec-head="true" className="flex items-center mb-1.5">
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

    const renderHanifAsideSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className={`${compact ? 'py-2' : 'py-2.5'} border-b border-dashed border-white/30`}
            >
              {renderHanifHeader(
                withContinuationTitle('Certifications', slice.isContinuation),
                Award,
                true
              )}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1.5"
                style={{ borderColor: accent }}
              >
                {items.map((cert, idx) => (
                  <div key={cert.id} data-cv-item={idx} className="relative">
                    <span
                      className="absolute -left-[17.5px] top-1 w-1.5 h-1.5 rounded-full"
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
        }
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className={`${compact ? 'py-2' : 'py-2.5'} border-b border-dashed border-white/30`}
            >
              {renderHanifHeader(
                withContinuationTitle('Formation', slice.isContinuation),
                GraduationCap,
                true
              )}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1.5"
                style={{ borderColor: accent }}
              >
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx} className="relative">
                    <span
                      className="absolute -left-[17.5px] top-1 w-1.5 h-1.5 rounded-full"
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
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className={`${compact ? 'py-2' : 'py-2.5'} border-b border-dashed border-white/30`}
            >
              {renderHanifHeader(
                withContinuationTitle('Langues', slice.isContinuation),
                Globe,
                true
              )}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1"
                style={{ borderColor: accent }}
              >
                {items.map((l, idx) => (
                  <div
                    key={l.id}
                    data-cv-item={idx}
                    className="relative flex justify-between gap-2 text-[7.5px]"
                  >
                    <span
                      className="absolute -left-[17.5px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    <span className="font-bold text-white">{l.name}</span>
                    <span className="text-white/75">{l.level}</span>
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
              className={`${compact ? 'py-2' : 'py-2.5'} border-b border-dashed border-white/30`}
            >
              {renderHanifHeader(
                withContinuationTitle('Intérêts', slice.isContinuation),
                Heart,
                true
              )}
              <div
                className="ml-2.5 pl-3.5 border-l flex flex-wrap gap-1"
                style={{ borderColor: accent }}
              >
                {items.map((item, idx) => (
                  <span
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7px] px-1.5 py-0.5 rounded bg-white/10 text-white/90"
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
              data-cv-col="aside"
              className="pt-2.5"
            >
              {renderHanifHeader(
                withContinuationTitle('Références', slice.isContinuation),
                Users,
                true
              )}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1.5"
                style={{ borderColor: accent }}
              >
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx} className="relative leading-snug">
                    <span
                      className="absolute -left-[17.5px] top-1 w-1.5 h-1.5 rounded-full"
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
        }
        default:
          return null;
      }
    };

    const renderHanifTimeline = (
      slice: ColumnSectionSlice,
      title: string,
      Icon: React.ComponentType<{ size?: number }>,
      items: {
        id: string;
        org: string;
        period?: string;
        role?: string;
        desc?: string;
      }[]
    ) => {
      if (items.length === 0) return null;
      return (
        <section
          key={`${slice.id}-${slice.startIndex}`}
          data-cv-sec={slice.id}
          data-cv-col="main"
        >
          {renderHanifHeader(withContinuationTitle(title, slice.isContinuation), Icon, false)}
          <div
            className={`ml-2.5 pl-3.5 border-l ${compact ? 'space-y-1.5' : 'space-y-2'}`}
            style={{ borderColor: accent }}
          >
            {items.map((item, idx) => (
              <div key={item.id} data-cv-item={idx} className="relative">
                <span
                  className="absolute -left-[17.5px] top-1 w-1.5 h-1.5 rounded-full"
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
    };

    const renderHanifMainSection = (slice: ColumnSectionSlice) => {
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
              {renderHanifHeader(
                withContinuationTitle('À propos', slice.isContinuation),
                User,
                false
              )}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1"
                style={{ borderColor: accent }}
              >
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[8px] leading-relaxed text-[#4B5563]"
                  >
                    {para}
                  </p>
                ))}
              </div>
            </section>
          );
        }
        case 'experiences': {
          const items = sliceItemsForPage(doc.experiences, slice).map((e) => ({
            id: e.id,
            org: e.company,
            period: e.period,
            role: e.role,
            desc: e.description,
          }));
          return renderHanifTimeline(slice, 'Expérience professionnelle', Briefcase, items);
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            org: e.company,
            period: e.period,
            role: e.role,
            desc: e.description,
          }));
          return renderHanifTimeline(slice, 'Stages', Layers, items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            org: p.title,
            period: p.period,
            role: p.role,
            desc: p.description,
          }));
          return renderHanifTimeline(slice, 'Projets', Sparkles, items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            org: v.company,
            period: v.period,
            role: v.role,
            desc: v.description,
          }));
          return renderHanifTimeline(slice, 'Bénévolat', Heart, items);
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
              {renderHanifHeader(
                withContinuationTitle('Réalisations', slice.isContinuation),
                Trophy,
                false
              )}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1"
                style={{ borderColor: accent }}
              >
                {items.map((a, idx) => (
                  <div
                    key={idx}
                    data-cv-item={idx}
                    className="relative text-[7.5px] text-[#374151]"
                  >
                    <span
                      className="absolute -left-[17.5px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    {a}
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
              {renderHanifHeader(
                withContinuationTitle('Publications', slice.isContinuation),
                BookOpen,
                false
              )}
              <div
                className="ml-2.5 pl-3.5 border-l space-y-1"
                style={{ borderColor: accent }}
              >
                {items.map((p, idx) => (
                  <div
                    key={idx}
                    data-cv-item={idx}
                    className="relative text-[7.5px] text-[#374151]"
                  >
                    <span
                      className="absolute -left-[17.5px] top-1 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    {p}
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
              data-cv-col="main"
            >
              {renderHanifHeader(
                withContinuationTitle('Compétences', slice.isContinuation),
                PieChart,
                false
              )}
              <div
                className="ml-2.5 pl-3.5 border-l grid grid-cols-2 gap-x-4 gap-y-1.5"
                style={{ borderColor: accent }}
              >
                {items.map((sk, idx) => {
                  const pct = Math.min(100, Math.max(30, sk.level * 20));
                  return (
                    <div
                      key={sk.id}
                      data-cv-item={idx}
                      className="flex items-center gap-2"
                    >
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
        }
        default:
          return null;
      }
    };

    return (
      <div
        className="flex-1 w-full bg-white text-[#27272A] flex"
        style={{ fontFamily }}
        data-next-aside-top="24"
        data-next-main-top="66"
        data-bottom-safe="26"
      >
        <aside
          data-cv-col-wrap="aside"
          className={`w-[38%] shrink-0 bg-[#3E3F42] text-white px-4 ${
            isFirstPage ? 'pb-5 pt-0' : 'py-5'
          } flex flex-col justify-start self-stretch`}
        >
          {isFirstPage && (
            <>
              <div className="flex justify-center mb-2.5">
                <div
                  className="w-26 pt-4 pb-2.5 px-2.5 rounded-b-full flex justify-center"
                  style={{ backgroundColor: accent }}
                >
                  <div className="w-21 h-21 rounded-full overflow-hidden border-[3px] border-white bg-[#2C2D30]">
                    {renderAvatarImage('w-full h-full text-xl', '#2C2D30', '#FFFFFF')}
                  </div>
                </div>
              </div>

              {contactRows.length > 0 && (
                <section className="pb-2.5 border-b border-dashed border-white/30">
                  {renderHanifHeader('Contact', User, true)}
                  <div
                    className="ml-2.5 pl-3.5 border-l space-y-1.5"
                    style={{ borderColor: accent }}
                  >
                    {contactRows.map((row, idx) => {
                      const Icon = row.Icon;
                      return (
                        <div key={idx} className="relative flex items-center gap-2 min-w-0">
                          <span
                            className="absolute -left-[17.5px] w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: accent }}
                          />
                          <span className="w-3.5 h-3.5 rounded-full bg-white text-[#3E3F42] flex items-center justify-center shrink-0">
                            <Icon size={8} />
                          </span>
                          <span className="text-[7.5px] text-white/90 break-words [overflow-wrap:anywhere] min-w-0">
                            {row.val}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {asideSlices.map(renderHanifAsideSection)}
        </aside>

        <div className="flex-1 min-w-0 bg-white flex flex-col relative self-stretch">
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

          <div
            data-cv-col-wrap="main"
            className="pr-5 pl-4 pt-5 pb-6 flex-1 flex flex-col justify-start"
          >
            {isFirstPage ? (
              <header className="bg-[#F2F2F2] px-4 py-3.5 mb-3 text-center shrink-0">
                <h1 className="text-[18px] font-extrabold uppercase tracking-wide text-[#111827] leading-tight">
                  {doc.personal.fullName || 'Nom Prénom'}
                </h1>
                <p className="text-[8.5px] uppercase tracking-[0.18em] text-[#52525B] mt-1">
                  {doc.personal.title}
                </p>
              </header>
            ) : (
              <header className="bg-[#F2F2F2] px-3.5 py-2 mb-3 flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0 truncate text-[9.5px] font-extrabold uppercase tracking-wide text-[#111827]">
                  {doc.personal.fullName || 'Nom Prénom'}
                  <span className="font-normal text-[#52525B]">
                    {' '}
                    · {doc.personal.title}
                  </span>
                </div>
                <span className="text-[7.5px] font-mono tabular-nums text-[#52525B] shrink-0">
                  Page {pageNum} / {totalPages}
                </span>
              </header>
            )}

            <div className={ultra ? 'space-y-2' : tight ? 'space-y-2.5' : 'space-y-3'}>
              {mainSlices.map(renderHanifMainSection)}
            </div>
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

    const hobbyIcons = [Palette, CameraIconPlaceholder, BookOpen, Heart];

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

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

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
      <div data-cv-sec-head="true" className="flex items-stretch h-6 my-1.5">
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

    const renderCrimsonAsideSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const items = sliceItemsForPage(summaryParagraphs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
              className="mb-2"
            >
              {renderCrimsonRibbon(
                withContinuationTitle('Profil', slice.isContinuation),
                User
              )}
              <div className="px-4 pt-1 space-y-1">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-white/85"
                  >
                    {para}
                  </p>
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
              className="mb-2"
            >
              {renderCrimsonRibbon(
                withContinuationTitle('Langues', slice.isContinuation),
                Globe
              )}
              <div className="px-4 pt-1 grid grid-cols-3 gap-1.5">
                {items.map((lang, idx) => (
                  <div key={lang.id} data-cv-item={idx}>
                    <CircularRing
                      percent={parseLanguagePercent(lang.level, slice.startIndex + idx)}
                      label={lang.name}
                      strokeColor={accent}
                      trackColor="#FFFFFF"
                      textColor="#FFFFFF"
                      labelColor="#E2E8F0"
                      labelTop={false}
                    />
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
              className="mb-2"
            >
              {renderCrimsonRibbon(
                withContinuationTitle('Loisirs', slice.isContinuation),
                Heart
              )}
              <div className="px-4 pt-1 grid grid-cols-4 gap-1.5 text-center">
                {items.map((item, idx) => {
                  const Icon = hobbyIcons[(slice.startIndex + idx) % hobbyIcons.length];
                  return (
                    <div
                      key={idx}
                      data-cv-item={idx}
                      className="flex flex-col items-center gap-1"
                    >
                      <Icon size={13} />
                      <span className="text-[6.5px] text-white/80 truncate w-full">
                        {item}
                      </span>
                    </div>
                  );
                })}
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
              className="mb-2"
            >
              {renderCrimsonRibbon(
                withContinuationTitle('Références', slice.isContinuation),
                Users
              )}
              <div className="px-4 pt-1 space-y-1.5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx} className="leading-snug text-[7.5px]">
                    <div className="font-bold text-white">{r.name}</div>
                    {r.detail && <div className="text-white/75">{r.detail}</div>}
                    {r.meta && <div className="text-white/60 text-[6.5px]">{r.meta}</div>}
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

    const renderCrimsonMainSection = (slice: ColumnSectionSlice) => {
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
              className="relative pl-3 border-l space-y-1.5"
              style={{ borderColor: accent }}
            >
              <GraduationCap
                size={22}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {items.map((edu, idx) => (
                <div key={edu.id} data-cv-item={idx} className="relative pr-6">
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
                  {edu.details && (
                    <p className="text-[7px] text-[#64748B] leading-snug mt-0.5">
                      {edu.details}
                    </p>
                  )}
                </div>
              ))}
            </section>
          );
        }
        case 'experiences':
        case 'internships':
        case 'volunteering': {
          const rawList =
            key === 'experiences'
              ? doc.experiences
              : key === 'internships'
                ? doc.internships
                : doc.volunteering;
          const list = sliceItemsForPage(rawList, slice);
          if (list.length === 0) return null;
          const WatermarkIcon =
            key === 'experiences' ? Briefcase : key === 'internships' ? Layers : Heart;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="relative pl-3 border-l space-y-1.5"
              style={{ borderColor: accent }}
            >
              <WatermarkIcon
                size={20}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {list.map((exp, idx) => (
                <div key={exp.id} data-cv-item={idx} className="relative pr-6">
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
                    <p className="text-[7px] text-[#64748B] leading-snug mt-0.5">
                      {exp.description}
                    </p>
                  )}
                </div>
              ))}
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
              data-cv-col="main"
              className="relative pl-3 border-l space-y-1.5"
              style={{ borderColor: accent }}
            >
              <Sparkles
                size={20}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {items.map((p, idx) => (
                <div key={p.id} data-cv-item={idx} className="relative pr-6">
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
                    <p className="text-[7px] text-[#64748B] leading-snug mt-0.5">
                      {p.description}
                    </p>
                  )}
                </div>
              ))}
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
              className="space-y-1.5"
            >
              {items.map((sk, idx) => {
                const pct = Math.min(100, Math.max(30, sk.level * 20));
                return (
                  <div key={sk.id} data-cv-item={idx} className="space-y-0.5">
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
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="relative pl-3 border-l space-y-1.5"
              style={{ borderColor: accent }}
            >
              <Award
                size={20}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {items.map((cert, idx) => (
                <div key={cert.id} data-cv-item={idx} className="relative pr-6">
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
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="relative pl-3 border-l space-y-1"
              style={{ borderColor: accent }}
            >
              <Trophy
                size={18}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {items.map((ach, idx) => (
                <div
                  key={idx}
                  data-cv-item={idx}
                  className="relative flex items-center gap-2 pr-6"
                >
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
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
              className="relative pl-3 border-l space-y-1"
              style={{ borderColor: accent }}
            >
              <FileText
                size={18}
                className="absolute right-0 top-0 text-[#CBD5E1]/60 pointer-events-none"
              />
              {items.map((pub, idx) => (
                <div
                  key={idx}
                  data-cv-item={idx}
                  className="relative flex items-center gap-2 pr-6"
                >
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
        }
        default:
          return null;
      }
    };

    return (
      <div
        className="flex-1 w-full bg-white text-[#1E293B] flex"
        style={{ fontFamily }}
        data-next-aside-top="22"
        data-next-main-top="54"
        data-bottom-safe="22"
      >
        <aside
          data-cv-col-wrap="aside"
          className="w-[36%] shrink-0 bg-[#0F2744] text-white py-4 flex flex-col justify-start self-stretch"
        >
          {isFirstPage && (
            <>
              <div className="flex flex-col items-center px-4 pb-3">
                {(() => {
                  const pinW = compact ? 84 : 100;
                  const pinH = compact ? 101 : 120;
                  const avatarSize = compact ? 70 : 84;
                  const avatarTop = compact ? 7 : 8;
                  return (
                    <div
                      className="relative shrink-0 flex justify-center"
                      style={{
                        width: `${pinW}px`,
                        height: `${pinH}px`,
                        marginBottom: compact ? '10px' : '12px',
                      }}
                    >
                      <svg
                        viewBox="0 0 100 120"
                        className="absolute inset-0 w-full h-full drop-shadow-md"
                        aria-hidden="true"
                      >
                        <path
                          d="M 50 118 L 16.06 83.94 A 48 48 0 1 1 83.94 83.94 Z"
                          fill={accent}
                        />
                      </svg>
                      <div
                        className="relative rounded-full overflow-hidden bg-[#163459] shrink-0"
                        style={{
                          width: `${avatarSize}px`,
                          height: `${avatarSize}px`,
                          marginTop: `${avatarTop}px`,
                        }}
                      >
                        {renderAvatarImage('w-full h-full text-xl', '#163459', '#FFFFFF')}
                      </div>
                    </div>
                  );
                })()}
                <h1 className="w-full text-[13.5px] font-extrabold uppercase tracking-wide text-center text-white leading-[1.22] break-words [overflow-wrap:anywhere]">
                  {doc.personal.fullName || 'Nom Prénom'}
                </h1>
                <p className="w-full text-[8.5px] uppercase tracking-[0.14em] text-white/80 text-center leading-snug mt-1.5 break-words">
                  {doc.personal.title}
                </p>
              </div>

              {contactRows.length > 0 && (
                <section className="mb-2">
                  {renderCrimsonRibbon('Contact', Phone)}
                  <div className="px-4 pt-1 space-y-1">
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
            </>
          )}

          {asideSlices.map(renderCrimsonAsideSection)}
        </aside>

        <div className="w-6 shrink-0 bg-white flex flex-col py-2 gap-1.5 self-stretch">
          {mainSlices.map((slice) => {
            const label = SPINE_LABELS[slice.id as CVSectionKey] || slice.id.toUpperCase();
            return (
              <div
                key={`${slice.id}-${slice.startIndex}`}
                className="flex-1 min-h-[42px] rounded-r-md flex items-center justify-center shadow-xs overflow-hidden"
                style={{ backgroundColor: accent }}
              >
                <span className="-rotate-90 whitespace-nowrap text-[6.5px] font-extrabold uppercase tracking-[0.1em] text-white">
                  {slice.isContinuation ? `${label} (SUITE)` : label}
                </span>
              </div>
            );
          })}
        </div>

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 bg-white px-4 py-4 flex flex-col justify-start"
        >
          {!isFirstPage && (
            <header className="pb-2 mb-2.5 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[9.5px] font-extrabold uppercase tracking-tight text-[#0F2744] truncate">
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[7px] font-mono tabular-nums text-[#64748B] shrink-0">
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}
          <div
            className={`flex-1 flex flex-col justify-start ${
              ultra ? 'gap-1.5' : tight ? 'gap-2' : 'gap-2.5'
            }`}
          >
            {mainSlices.map(renderCrimsonMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 6 : SAM MONOCHROME (Dôme Anthracite #333333 & Gris Doux #EAEAEA)
     ============================================================================ */
  if (template.layout === 'sam-monochrome') {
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
    const samMainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
      'skills',
      'languages',
      'interests',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', samAsideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', samMainOrder);

    const renderSamCircleHeader = (
      title: string,
      Icon: React.ComponentType<{ size?: number }>,
      onDark = false
    ) => (
      <div data-cv-sec-head="true" className="flex items-center gap-2 mb-1.5">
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

    const renderSamAsideSection = (slice: ColumnSectionSlice) => {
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
              {renderSamCircleHeader(
                withContinuationTitle('Formation', slice.isContinuation),
                GraduationCap,
                true
              )}
              <div className="space-y-1.5">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx} className="leading-snug">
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
              {renderSamCircleHeader(
                withContinuationTitle('Certifications', slice.isContinuation),
                Award,
                true
              )}
              <div className="space-y-1.5">
                {items.map((c, idx) => (
                  <div key={c.id} data-cv-item={idx} className="leading-snug">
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
              {renderSamCircleHeader(
                withContinuationTitle('Références', slice.isContinuation),
                Users,
                true
              )}
              <div className="space-y-1.5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx} className="leading-snug">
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
        }
        default:
          return null;
      }
    };

    const renderSamEntryList = (
      slice: ColumnSectionSlice,
      title: string,
      Icon: React.ComponentType<{ size?: number }>,
      items: {
        id: string;
        title: string;
        period?: string;
        sub?: string;
        desc?: string;
      }[]
    ) => {
      if (items.length === 0) return null;
      return (
        <section
          key={`${slice.id}-${slice.startIndex}`}
          data-cv-sec={slice.id}
          data-cv-col="main"
        >
          {renderSamCircleHeader(withContinuationTitle(title, slice.isContinuation), Icon, false)}
          <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
            {items.map((item, idx) => (
              <div key={item.id} data-cv-item={idx}>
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
    };

    const renderSamMainSection = (slice: ColumnSectionSlice) => {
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
              {renderSamCircleHeader(
                withContinuationTitle('À propos', slice.isContinuation),
                User,
                false
              )}
              <div className="space-y-1">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[8px] leading-relaxed text-[#4B5563]"
                  >
                    {para}
                  </p>
                ))}
              </div>
            </section>
          );
        }
        case 'experiences': {
          const items = sliceItemsForPage(doc.experiences, slice).map((e) => ({
            id: e.id,
            title: e.role,
            period: e.period,
            sub: `${e.company}${e.location ? ` / ${e.location}` : ''}`,
            desc: e.description,
          }));
          return renderSamEntryList(slice, 'Expérience professionnelle', Briefcase, items);
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            title: e.role,
            period: e.period,
            sub: `${e.company}${e.location ? ` / ${e.location}` : ''}`,
            desc: e.description,
          }));
          return renderSamEntryList(slice, 'Stages', Layers, items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            title: p.title,
            period: p.period,
            sub: p.role,
            desc: p.description,
          }));
          return renderSamEntryList(slice, 'Projets', Sparkles, items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            title: v.role,
            period: v.period,
            sub: `${v.company}${v.location ? ` / ${v.location}` : ''}`,
            desc: v.description,
          }));
          return renderSamEntryList(slice, 'Bénévolat', Heart, items);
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
              {renderSamCircleHeader(
                withContinuationTitle('Réalisations', slice.isContinuation),
                Trophy,
                false
              )}
              <ul className="space-y-1 text-[8px] text-[#374151]">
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
            >
              {renderSamCircleHeader(
                withContinuationTitle('Publications', slice.isContinuation),
                BookOpen,
                false
              )}
              <ul className="space-y-1 text-[8px] text-[#374151]">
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
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderSamCircleHeader(
                withContinuationTitle('Compétences', slice.isContinuation),
                PieChart,
                false
              )}
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                {items.map((sk, idx) => {
                  const pct = Math.min(100, Math.max(30, sk.level * 20));
                  return (
                    <div
                      key={sk.id}
                      data-cv-item={idx}
                      className="flex items-center gap-2"
                    >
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
              {renderSamCircleHeader(
                withContinuationTitle('Langues', slice.isContinuation),
                Globe,
                false
              )}
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[8px] font-bold uppercase text-[#1F2937]">
                {items.map((l, idx) => (
                  <li key={l.id} data-cv-item={idx} className="truncate">
                    • {l.name}{' '}
                    <span className="font-normal text-[#4B5563] normal-case">
                      ({l.level})
                    </span>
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
              data-cv-col="main"
            >
              {renderSamCircleHeader(
                withContinuationTitle('Loisirs', slice.isContinuation),
                Flag,
                false
              )}
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[8px] font-bold uppercase text-[#1F2937]">
                {items.map((item, idx) => (
                  <li key={idx} data-cv-item={idx} className="truncate">
                    • {item}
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

    return (
      <div
        className="flex-1 w-full bg-white text-[#1F2937] flex"
        style={{ fontFamily }}
        data-next-aside-top="28"
        data-next-main-top="58"
        data-bottom-safe="24"
      >
        <aside
          data-cv-col-wrap="aside"
          className="w-[35%] shrink-0 bg-[#EAEAEA] text-[#1F2937] flex flex-col justify-between self-stretch"
        >
          {isFirstPage && (
            <div>
              <div
                className="text-white pt-5 pb-11 px-3 text-center rounded-b-[40px]"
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
                  className="w-25 h-25 rounded-full border-[5px] bg-white overflow-hidden shadow-sm"
                  style={{ borderColor: accent }}
                >
                  {renderAvatarImage('w-full h-full text-2xl', '#E5E7EB', accent)}
                </div>
              </div>

              {contactRows.length > 0 && (
                <section className="px-4 pt-3.5 pb-2.5">
                  {renderSamCircleHeader('Contact', User, false)}
                  <div className="space-y-1.5">
                    {contactRows.map((row, idx) => {
                      const Icon = row.Icon;
                      return (
                        <div key={idx} className="flex items-start gap-2 text-[8px] min-w-0">
                          <Icon size={9.5} className="shrink-0 mt-0.5 text-[#374151]" />
                          <span className="text-[#1F2937] break-words [overflow-wrap:anywhere] min-w-0">
                            {row.val}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {(asideSlices.length > 0 || !isFirstPage) && (
            <div
              className={`text-white ${
                isFirstPage ? 'rounded-t-[105px] pt-8 mt-1.5' : 'pt-6'
              } pb-5 px-4 space-y-3 flex-1`}
              style={{ backgroundColor: accent }}
            >
              {asideSlices.map(renderSamAsideSection)}
            </div>
          )}
        </aside>

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 bg-white px-5 py-5 flex flex-col justify-start"
        >
          {!isFirstPage && (
            <header className="pb-2 mb-3 border-b border-[#D1D5DB] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[10px] font-extrabold uppercase tracking-tight text-[#111827] truncate">
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[7.5px] font-mono tabular-nums text-[#6B7280] shrink-0">
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}
          <div className={ultra ? 'space-y-2' : tight ? 'space-y-2.5' : 'space-y-3'}>
            {mainSlices.map(renderSamMainSection)}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

function CameraIconPlaceholder({ size = 13 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}
