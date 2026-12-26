import React from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  FileText,
  Globe,
  GraduationCap,
  Heart,
  Layers,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { CVSectionKey } from '../../../types/wemantche';
import {
  ColumnSectionSlice,
  DeterministicQrSvg,
  filterOrderedKeys,
  getPageColumnSlices,
  sliceItemsForPage,
  splitDescriptionBullets,
  splitSummaryParagraphs,
  TemplateRenderProps,
  withContinuationTitle,
} from '../cvShared';

export function renderNewCollectionTemplate(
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
  const isFirstPage = isMeasurePass || !pageSlice || pageSlice.isFirstPage;
  const pageNum = pageSlice ? pageSlice.pageIndex + 1 : 1;
  const totalPages = pageSlice ? pageSlice.totalPages : 1;
  const summaryParagraphs = splitSummaryParagraphs(doc.personal.summary);

  const serifHeadingFont = '"Playfair Display", "Lora", Georgia, serif';

  /* ============================================================================
     MODÈLE 13 : ETHAN ATELIER (Ardoise #1D2733, Or Bronze #C9924A & Serif)
     ============================================================================ */
  if (template.layout === 'ethan-atelier') {
    const contactRows = [
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.location, Icon: MapPin },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'skills',
      'certifications',
      'languages',
      'interests',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'education',
      'volunteering',
      'achievements',
      'publications',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderAtelierAsideHeading = (label: string) => (
      <div
        data-cv-sec-head="true"
        className="flex items-center gap-1.5 pt-2 border-t mb-1.5"
        style={{ borderColor: accent }}
      >
        <span className="text-[7px]" style={{ color: accent }}>
          ◆
        </span>
        <h3
          className="text-[9.5px] font-bold uppercase tracking-[0.07em]"
          style={{ color: accent, fontFamily: serifHeadingFont }}
        >
          {label}
        </h3>
      </div>
    );

    const renderAtelierMainHeading = (label: string) => (
      <div
        data-cv-sec-head="true"
        className="flex items-center gap-1.5 pb-1 mb-2 border-b"
        style={{ borderColor: accent }}
      >
        <span className="text-[7.5px]" style={{ color: accent }}>
          ◆
        </span>
        <h2
          className="text-[10px] font-bold uppercase tracking-[0.08em]"
          style={{ color: accent, fontFamily: serifHeadingFont }}
        >
          {label}
        </h2>
      </div>
    );

    const renderAtelierAsideSection = (slice: ColumnSectionSlice) => {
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
              {renderAtelierAsideHeading(
                withContinuationTitle('Compétences', slice.isContinuation)
              )}
              <ul className="space-y-1 text-[7.5px] text-white/90">
                {items.map((sk, idx) => (
                  <li
                    key={sk.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span className="text-white/75">•</span>
                    <span className="leading-snug">{sk.name}</span>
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
              {renderAtelierAsideHeading(
                withContinuationTitle('Certifications', slice.isContinuation)
              )}
              <ul className="space-y-1.5 text-[7.5px] text-white/90">
                {items.map((c, idx) => (
                  <li
                    key={c.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5 leading-snug"
                  >
                    <span className="text-white/75">•</span>
                    <div>
                      <div className="font-semibold text-white">{c.title}</div>
                      <div className="text-white/70 text-[7px]">
                        {c.issuer}
                        {c.year ? ` · ${c.year}` : ''}
                      </div>
                    </div>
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
            >
              {renderAtelierAsideHeading(
                withContinuationTitle('Langues', slice.isContinuation)
              )}
              <ul className="space-y-1 text-[7.5px] text-white/90">
                {items.map((l, idx) => (
                  <li
                    key={l.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span className="text-white/75">•</span>
                    <span>
                      {l.name} ({l.level})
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
              data-cv-col="aside"
            >
              {renderAtelierAsideHeading(
                withContinuationTitle('Centres d’intérêt', slice.isContinuation)
              )}
              <ul className="space-y-1 text-[7.5px] text-white/90">
                {items.map((item, idx) => (
                  <li
                    key={idx}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span className="text-white/75">•</span>
                    <span>{item}</span>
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
              data-cv-col="aside"
            >
              {renderAtelierAsideHeading(
                withContinuationTitle('Références', slice.isContinuation)
              )}
              <div className="space-y-1.5 text-[7px] text-white/85">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <div className="font-bold text-white">{r.name}</div>
                    {r.detail && <div className="text-white/70">{r.detail}</div>}
                    {r.meta && <div className="text-white/55">{r.meta}</div>}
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

    const renderAtelierEntries = (
      slice: ColumnSectionSlice,
      title: string,
      Icon: React.ComponentType<{ size?: number }>,
      items: {
        id: string;
        heading: string;
        sub?: string;
        location?: string;
        period?: string;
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
          {renderAtelierMainHeading(
            withContinuationTitle(title, slice.isContinuation)
          )}
          <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
            {items.map((item, idx) => {
              const bullets = item.desc ? splitDescriptionBullets(item.desc) : [];
              return (
                <div key={item.id} data-cv-item={idx}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className="w-4 h-4 rounded-[3px] flex items-center justify-center text-white shrink-0 mt-0.5"
                        style={{ backgroundColor: accent }}
                      >
                        <Icon size={9} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[8.5px] font-bold text-[#1D2733] leading-tight">
                          {item.heading}
                        </div>
                        {item.sub && (
                          <div className="text-[7.5px] text-[#475569] leading-snug">
                            {item.sub}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5 text-[7px] text-[#475569] font-mono tabular-nums">
                      {item.location && (
                        <div className="flex items-center justify-end gap-1">
                          <MapPin size={8} style={{ color: accent }} />
                          <span>{item.location}</span>
                        </div>
                      )}
                      {item.period && (
                        <div className="flex items-center justify-end gap-1">
                          <Calendar size={8} style={{ color: accent }} />
                          <span>{item.period}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  {bullets.length > 0 && (
                    <ul className="pl-6 mt-1 space-y-0.5 text-[7.5px] text-[#334155]">
                      {bullets.map((b, bi) => (
                        <li key={bi} className="flex items-start gap-1.5">
                          <span className="text-[#1D2733]">•</span>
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

    const renderAtelierMainSection = (slice: ColumnSectionSlice) => {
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
              {renderAtelierMainHeading(
                withContinuationTitle('Profil professionnel', slice.isContinuation)
              )}
              <div className="space-y-1.5">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-[#334155]"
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
            heading: e.role,
            sub: e.company,
            location: e.location || doc.personal.location,
            period: e.period,
            desc: e.description,
          }));
          return renderAtelierEntries(
            slice,
            'Expérience professionnelle',
            Briefcase,
            items
          );
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            heading: e.role,
            sub: e.company,
            location: e.location || doc.personal.location,
            period: e.period,
            desc: e.description,
          }));
          return renderAtelierEntries(slice, 'Stages', Layers, items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            heading: p.title,
            sub: p.role,
            period: p.period,
            desc: p.description,
          }));
          return renderAtelierEntries(slice, 'Projets', Sparkles, items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            heading: v.role,
            sub: v.company,
            location: v.location,
            period: v.period,
            desc: v.description,
          }));
          return renderAtelierEntries(
            slice,
            'Engagement associatif',
            Heart,
            items
          );
        }
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice).map((edu) => ({
            id: edu.id,
            heading: edu.degree,
            sub: edu.school,
            location: doc.personal.location,
            period: edu.year,
            desc: edu.details,
          }));
          return renderAtelierEntries(slice, 'Formation', GraduationCap, items);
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
              {renderAtelierMainHeading(
                withContinuationTitle('Réalisations', slice.isContinuation)
              )}
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {items.map((a, idx) => (
                  <li
                    key={idx}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span style={{ color: accent }}>◆</span>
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
              {renderAtelierMainHeading(
                withContinuationTitle('Publications', slice.isContinuation)
              )}
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {items.map((p, idx) => (
                  <li
                    key={idx}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span style={{ color: accent }}>◆</span>
                    <span>{p}</span>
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
        className="flex-1 w-full bg-white text-[#1D2733] flex"
        style={{ fontFamily }}
        data-next-aside-top="24"
        data-next-main-top="58"
        data-bottom-safe="22"
      >
        <aside
          data-cv-col-wrap="aside"
          className="w-[36%] shrink-0 bg-[#1D2733] text-white px-4 py-5 flex flex-col justify-start gap-3 self-stretch"
        >
          {isFirstPage && (
            <>
              <div className="flex justify-center pt-1 pb-1">
                <div
                  className={`${compact ? 'w-24 h-24' : 'w-28 h-28'} rounded-full overflow-hidden border-[1.5px] p-0.5`}
                  style={{ borderColor: accent }}
                >
                  <div className="w-full h-full rounded-full overflow-hidden">
                    {renderAvatarImage('w-full h-full text-2xl', '#283546', '#FFFFFF')}
                  </div>
                </div>
              </div>

              {contactRows.length > 0 && (
                <section className="space-y-1.5">
                  {contactRows.map((row, idx) => {
                    const Icon = row.Icon;
                    return (
                      <div key={idx} className="flex items-center gap-2 text-[7.5px] min-w-0">
                        <span
                          className="w-4 h-4 rounded-[3px] flex items-center justify-center shrink-0 text-[#1D2733]"
                          style={{ backgroundColor: accent }}
                        >
                          <Icon size={8.5} />
                        </span>
                        <span className="truncate text-white/95">{row.val}</span>
                      </div>
                    );
                  })}
                </section>
              )}
            </>
          )}

          <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
            {asideSlices.map(renderAtelierAsideSection)}
          </div>
        </aside>

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 bg-white px-5 py-5 flex flex-col justify-start"
        >
          {isFirstPage ? (
            <header className="pb-3 shrink-0">
              <h1
                className="text-[22px] font-bold uppercase tracking-[0.04em] leading-none text-[#1D2733]"
                style={{ fontFamily: serifHeadingFont }}
              >
                {doc.personal.fullName || 'Nom Prénom'}
              </h1>
              <p className="text-[9.5px] font-medium uppercase tracking-[0.14em] text-[#475569] mt-1.5">
                {doc.personal.title}
              </p>
            </header>
          ) : (
            <header className="pb-2 mb-2.5 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-[7px]" style={{ color: accent }}>
                  ◆
                </span>
                <span
                  className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#1D2733] truncate"
                  style={{ fontFamily: serifHeadingFont }}
                >
                  {doc.personal.fullName || 'Nom Prénom'}
                </span>
                <span className="text-[7.5px] uppercase tracking-[0.12em] text-[#64748B] truncate">
                  · {doc.personal.title}
                </span>
              </div>
              <span className="text-[7.5px] font-mono tabular-nums text-[#64748B] shrink-0">
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}

          <div className={tight ? 'space-y-2' : 'space-y-3'}>
            {mainSlices.map(renderAtelierMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 14 : SARAH BORDEAUX (Bordeaux Pinstripe #4A142D & Or #D4A73A)
     ============================================================================ */
  if (template.layout === 'sarah-bordeaux') {
    const contactRows = [
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.location, Icon: MapPin },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'skills',
      'certifications',
      'languages',
      'interests',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'education',
      'volunteering',
      'achievements',
      'publications',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderBordeauxAsideBanner = (label: string) => (
      <div
        data-cv-sec-head="true"
        className="border-t border-b py-1 mb-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-white"
        style={{ borderColor: accent }}
      >
        {label}
      </div>
    );

    const renderBordeauxRightHeader = (
      label: string,
      Icon: React.ComponentType<{ size?: number }>
    ) => (
      <div className="mb-2" data-cv-sec-head="true">
        <div className="flex items-center gap-2 pb-1">
          <span className="w-5 h-5 rounded-[4px] bg-[#4A142D] text-white flex items-center justify-center shrink-0">
            <Icon size={11} />
          </span>
          <h2 className="text-[11px] font-extrabold uppercase tracking-[0.05em] text-[#4A142D]">
            {label}
          </h2>
        </div>
        <div className="h-[1.5px] w-full" style={{ backgroundColor: accent }} />
      </div>
    );

    const renderBordeauxAsideSection = (slice: ColumnSectionSlice) => {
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
              {renderBordeauxAsideBanner(
                withContinuationTitle('Compétences', slice.isContinuation)
              )}
              <ul className="space-y-1 text-[7.5px] text-white/95">
                {items.map((sk, idx) => (
                  <li
                    key={sk.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span>•</span>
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
              {renderBordeauxAsideBanner(
                withContinuationTitle('Certifications', slice.isContinuation)
              )}
              <ul className="space-y-1 text-[7.5px] text-white/95">
                {items.map((c, idx) => (
                  <li
                    key={c.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5 leading-snug"
                  >
                    <span>•</span>
                    <span>
                      {c.title}
                      {c.year ? ` (${c.year})` : ''}
                    </span>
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
            >
              {renderBordeauxAsideBanner(
                withContinuationTitle('Langues', slice.isContinuation)
              )}
              <ul className="space-y-1 text-[7.5px] text-white/95">
                {items.map((l, idx) => (
                  <li
                    key={l.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span>•</span>
                    <span>
                      {l.name} ({l.level})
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
              data-cv-col="aside"
            >
              {renderBordeauxAsideBanner(
                withContinuationTitle('Loisirs', slice.isContinuation)
              )}
              <ul className="space-y-1 text-[7.5px] text-white/95">
                {items.map((item, idx) => (
                  <li
                    key={idx}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span>•</span>
                    <span>{item}</span>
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
              data-cv-col="aside"
            >
              {renderBordeauxAsideBanner(
                withContinuationTitle('Références', slice.isContinuation)
              )}
              <div className="space-y-1 text-[7px] text-white/90">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <div className="font-bold text-white">{r.name}</div>
                    {r.detail && <div className="text-white/75">{r.detail}</div>}
                    {r.meta && <div className="text-white/60">{r.meta}</div>}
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

    const renderBordeauxMainSection = (slice: ColumnSectionSlice) => {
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
              {renderBordeauxRightHeader(
                withContinuationTitle('Profil professionnel', slice.isContinuation),
                User
              )}
              <div className="space-y-1.5">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[8px] leading-relaxed text-[#1F2937]"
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
          const headingMap: Record<
            string,
            { title: string; Icon: React.ComponentType<{ size?: number }> }
          > = {
            experiences: { title: 'Expérience professionnelle', Icon: Briefcase },
            internships: { title: 'Stages', Icon: Layers },
            projects: { title: 'Projets clés', Icon: Sparkles },
            volunteering: { title: 'Bénévolat', Icon: Heart },
          };
          const rawItems =
            key === 'experiences'
              ? doc.experiences.map((e) => ({
                  id: e.id,
                  title: e.role,
                  meta: [
                    [e.company, e.location].filter(Boolean).join(', '),
                    e.period,
                  ]
                    .filter(Boolean)
                    .join('  |  '),
                  desc: e.description,
                }))
              : key === 'internships'
                ? doc.internships.map((e) => ({
                    id: e.id,
                    title: e.role,
                    meta: [
                      [e.company, e.location].filter(Boolean).join(', '),
                      e.period,
                    ]
                      .filter(Boolean)
                      .join('  |  '),
                    desc: e.description,
                  }))
                : key === 'projects'
                  ? doc.projects.map((p) => ({
                      id: p.id,
                      title: p.title,
                      meta: [p.role, p.period].filter(Boolean).join('  |  '),
                      desc: p.description,
                    }))
                  : doc.volunteering.map((v) => ({
                      id: v.id,
                      title: v.role,
                      meta: [v.company, v.period].filter(Boolean).join('  |  '),
                      desc: v.description,
                    }));

          const items = sliceItemsForPage(rawItems, slice);
          if (items.length === 0) return null;

          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderBordeauxRightHeader(
                withContinuationTitle(
                  headingMap[key].title,
                  slice.isContinuation
                ),
                headingMap[key].Icon
              )}
              <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
                {items.map((item, idx) => {
                  const bullets = item.desc ? splitDescriptionBullets(item.desc) : [];
                  return (
                    <div key={item.id} data-cv-item={idx}>
                      <div className="text-[9.5px] font-extrabold text-[#111827] leading-tight">
                        {item.title}
                      </div>
                      {item.meta && (
                        <div className="text-[8px] font-medium text-[#374151] font-mono tabular-nums mt-0.5">
                          {item.meta}
                        </div>
                      )}
                      {bullets.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-[7.5px] text-[#334155]">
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
              {renderBordeauxRightHeader(
                withContinuationTitle('Formation', slice.isContinuation),
                GraduationCap
              )}
              <div className="space-y-1.5">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx}>
                    <div className="text-[9.5px] font-extrabold text-[#111827]">
                      {edu.degree}
                    </div>
                    <div className="text-[8px] text-[#374151] font-mono tabular-nums">
                      {edu.school}  |  {edu.year}
                    </div>
                    {edu.details && (
                      <p className="text-[7.5px] text-[#475569] mt-0.5">
                        {edu.details}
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
              {renderBordeauxRightHeader(
                withContinuationTitle('Distinctions', slice.isContinuation),
                Trophy
              )}
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {items.map((a, idx) => (
                  <li
                    key={idx}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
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
              {renderBordeauxRightHeader(
                withContinuationTitle('Publications', slice.isContinuation),
                FileText
              )}
              <ul className="space-y-0.5 text-[7.5px] text-[#334155]">
                {items.map((p, idx) => (
                  <li
                    key={idx}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span>•</span>
                    <span>{p}</span>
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
        className="flex-1 w-full bg-white text-[#111827] flex"
        style={{ fontFamily }}
        data-next-aside-top="20"
        data-next-main-top="58"
        data-bottom-safe="22"
      >
        <aside
          data-cv-col-wrap="aside"
          className="w-[36%] shrink-0 text-white px-4 py-4 flex flex-col justify-start gap-2.5 self-stretch"
          style={{
            backgroundColor: '#4A142D',
            backgroundImage:
              'repeating-linear-gradient(-38deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1.5px, transparent 1.5px, transparent 9px)',
          }}
        >
          {isFirstPage && (
            <>
              <div className="flex flex-col items-center text-center">
                <div
                  className={`${compact ? 'w-24 h-24' : 'w-28 h-28'} rounded-full overflow-hidden border-[2.5px] border-white shadow-sm mb-2.5`}
                >
                  {renderAvatarImage('w-full h-full text-2xl', '#5C1B39', '#FFFFFF')}
                </div>
                <h1 className="text-[16px] font-extrabold uppercase leading-tight tracking-wide text-white">
                  {firstName}
                  {lastName ? (
                    <>
                      <br />
                      {lastName}
                    </>
                  ) : null}
                </h1>
                <p className="text-[8.5px] uppercase tracking-[0.12em] text-white/90 mt-1">
                  {doc.personal.title}
                </p>
                <div
                  className="w-full h-[2px] mt-2.5"
                  style={{ backgroundColor: accent }}
                />
              </div>

              {contactRows.length > 0 && (
                <section className="space-y-1.5">
                  {contactRows.map((row, idx) => {
                    const Icon = row.Icon;
                    return (
                      <div key={idx} className="flex items-center gap-2 text-[7.5px] min-w-0">
                        <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0 text-white">
                          <Icon size={9} />
                        </span>
                        <span className="truncate text-white/95">{row.val}</span>
                      </div>
                    );
                  })}
                </section>
              )}
            </>
          )}

          <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
            {asideSlices.map(renderBordeauxAsideSection)}
          </div>
        </aside>

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 bg-white px-5 py-5 flex flex-col justify-start"
        >
          {!isFirstPage && (
            <header className="pb-2 mb-2.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: '#4A142D', borderBottom: `2px solid ${accent}` }}
                />
                <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#4A142D] truncate">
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

          <div className={tight ? 'space-y-2.5' : 'space-y-3.5'}>
            {mainSlices.map(renderBordeauxMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 15 : HENSON SABLE (Pierre #E5DFD5, Crème #F3EFEA & Expresso #3E2A1E)
     ============================================================================ */
  if (template.layout === 'henson-sable') {
    const contactRows = [
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: User },
      { val: doc.personal.location, Icon: MapPin },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'education',
      'skills',
      'achievements',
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
      'publications',
      'references',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderHensonRuleHeading = (label: string) => (
      <div className="flex items-center gap-2 mb-1.5" data-cv-sec-head="true">
        <h2
          className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] shrink-0"
          style={{ color: accent }}
        >
          {label}
        </h2>
        <span className="flex-1 h-px bg-[#786557]/50" />
      </div>
    );

    const renderHensonAsideSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      const titleMap: Record<string, string> = {
        education: 'Formation',
        skills: 'Compétences',
        achievements: 'Réalisations',
        certifications: 'Certifications',
        languages: 'Langues',
        interests: 'Centres d’intérêt',
      };

      let body: React.ReactNode = null;
      if (key === 'education') {
        const items = sliceItemsForPage(doc.education, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="space-y-1.5 text-[7.5px] text-[#3E2A1E]">
            {items.map((edu, idx) => (
              <li
                key={edu.id}
                data-cv-item={idx}
                className="flex items-start gap-1.5 leading-snug"
              >
                <span>•</span>
                <div>
                  <div className="font-bold">{edu.school}</div>
                  <div className="text-[7px] text-[#5C4638]">{edu.degree}</div>
                  <div className="text-[7px] font-mono tabular-nums text-[#5C4638]">
                    {edu.year}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        );
      } else if (key === 'skills') {
        const items = sliceItemsForPage(doc.skills, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="space-y-0.5 text-[7.5px] text-[#3E2A1E]">
            {items.map((sk, idx) => (
              <li
                key={sk.id}
                data-cv-item={idx}
                className="flex items-start gap-1.5"
              >
                <span>•</span>
                <span>{sk.name}</span>
              </li>
            ))}
          </ul>
        );
      } else if (key === 'achievements') {
        const items = sliceItemsForPage(cleanAchievements, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="space-y-1 text-[7.5px] text-[#3E2A1E]">
            {items.map((a, idx) => (
              <li
                key={idx}
                data-cv-item={idx}
                className="flex items-start gap-1.5 leading-snug"
              >
                <span>•</span>
                <span>{a}</span>
              </li>
            ))}
          </ul>
        );
      } else if (key === 'certifications') {
        const items = sliceItemsForPage(doc.certifications, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="space-y-1 text-[7.5px] text-[#3E2A1E]">
            {items.map((c, idx) => (
              <li
                key={c.id}
                data-cv-item={idx}
                className="flex items-start gap-1.5"
              >
                <span>•</span>
                <span>
                  {c.title}
                  {c.issuer ? ` — ${c.issuer}` : ''}
                </span>
              </li>
            ))}
          </ul>
        );
      } else if (key === 'languages') {
        const items = sliceItemsForPage(doc.languages, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="space-y-0.5 text-[7.5px] text-[#3E2A1E]">
            {items.map((l, idx) => (
              <li
                key={l.id}
                data-cv-item={idx}
                className="flex items-start gap-1.5"
              >
                <span>•</span>
                <span>
                  {l.name} ({l.level})
                </span>
              </li>
            ))}
          </ul>
        );
      } else if (key === 'interests') {
        const items = sliceItemsForPage(cleanInterests, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="flex flex-wrap gap-x-2 gap-y-0.5 text-[7.5px] text-[#3E2A1E]">
            {items.map((it, idx) => (
              <li key={idx} data-cv-item={idx}>
                {idx > 0 ? '· ' : ''}
                {it}
              </li>
            ))}
          </ul>
        );
      }

      if (!body) return null;

      return (
        <section
          key={`${key}-${slice.startIndex}`}
          data-cv-sec={key}
          data-cv-col="aside"
          className="pt-2 border-t border-[#786557]/45"
        >
          <h3
            data-cv-sec-head="true"
            className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] mb-1.5"
            style={{ color: accent }}
          >
            {withContinuationTitle(titleMap[key] || key, slice.isContinuation)}
          </h3>
          {body}
        </section>
      );
    };

    const renderHensonEntries = (
      slice: ColumnSectionSlice,
      title: string,
      items: {
        id: string;
        role: string;
        company?: string;
        period?: string;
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
          {renderHensonRuleHeading(
            withContinuationTitle(title, slice.isContinuation)
          )}
          <div className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
            {items.map((item, idx) => {
              const bullets = item.desc ? splitDescriptionBullets(item.desc) : [];
              return (
                <div key={item.id} data-cv-item={idx}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: accent }}
                      />
                      <span className="text-[9px] font-extrabold text-[#1F150F] truncate">
                        {item.role}
                      </span>
                    </div>
                    {item.period && (
                      <span className="text-[8.5px] font-bold font-mono tabular-nums text-[#1F150F] shrink-0">
                        {item.period}
                      </span>
                    )}
                  </div>
                  {item.company && (
                    <div className="pl-4.5 text-[8.5px] font-medium text-[#3E2A1E] mt-0.5">
                      {item.company}
                    </div>
                  )}
                  {bullets.length > 0 && (
                    <ul className="pl-6 mt-1 space-y-0.5 text-[7.5px] text-[#4A372B]">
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

    const renderHensonMainSection = (slice: ColumnSectionSlice) => {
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
              {renderHensonRuleHeading(
                withContinuationTitle('Profil professionnel', slice.isContinuation)
              )}
              <div className="space-y-1.5">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-[#3E2A1E]"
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
            role: e.role,
            company: e.company,
            period: e.period,
            desc: e.description,
          }));
          return renderHensonEntries(slice, 'Expérience professionnelle', items);
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            role: e.role,
            company: e.company,
            period: e.period,
            desc: e.description,
          }));
          return renderHensonEntries(slice, 'Stages', items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            role: p.title,
            company: p.role,
            period: p.period,
            desc: p.description,
          }));
          return renderHensonEntries(slice, 'Projets marquants', items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            role: v.role,
            company: v.company,
            period: v.period,
            desc: v.description,
          }));
          return renderHensonEntries(
            slice,
            'Engagements & Organisations',
            items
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
              {renderHensonRuleHeading(
                withContinuationTitle('Publications', slice.isContinuation)
              )}
              <ul className="space-y-0.5 text-[7.5px] text-[#3E2A1E]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {p}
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
              {renderHensonRuleHeading(
                withContinuationTitle('Références', slice.isContinuation)
              )}
              <div className="grid grid-cols-2 gap-2 text-[7.5px] text-[#3E2A1E]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <div className="font-bold">{r.name}</div>
                    {r.detail && <div className="text-[#5C4638]">{r.detail}</div>}
                    {r.meta && <div className="text-[#786557]">{r.meta}</div>}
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
        className="flex-1 w-full bg-[#F3EFEA] text-[#3E2A1E] flex relative"
        style={{ fontFamily }}
        data-next-aside-top="24"
        data-next-main-top="56"
        data-bottom-safe="22"
      >
        {isFirstPage && (
          <div
            aria-hidden="true"
            className="absolute top-0 right-0 w-10 h-11 z-10 opacity-90"
            style={{ backgroundColor: accent }}
          />
        )}

        <aside
          data-cv-col-wrap="aside"
          className="w-[36%] shrink-0 bg-[#E5DFD5] px-4 py-5 flex flex-col justify-start gap-2.5 self-stretch"
        >
          {isFirstPage && (
            <>
              <div className="relative pt-2 pl-2 pb-1 flex justify-center">
                <div
                  aria-hidden="true"
                  className="absolute top-0 left-1 w-18 h-20 opacity-85"
                  style={{ backgroundColor: accent }}
                />
                <div
                  className={`relative z-10 ${compact ? 'w-23 h-23' : 'w-26 h-26'} overflow-hidden shadow-xs`}
                >
                  {renderAvatarImage('w-full h-full text-2xl', '#5C4638', '#FFFFFF')}
                </div>
              </div>

              {contactRows.length > 0 && (
                <section className="pt-1">
                  <h3
                    className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] mb-1.5"
                    style={{ color: accent }}
                  >
                    Contact
                  </h3>
                  <div className="space-y-1.5">
                    {contactRows.map((row, idx) => {
                      const Icon = row.Icon;
                      return (
                        <div key={idx} className="flex items-center gap-2 text-[7.5px] min-w-0">
                          <span
                            className="w-4 h-4 rounded-full border flex items-center justify-center shrink-0"
                            style={{ borderColor: accent, color: accent }}
                          >
                            <Icon size={8} />
                          </span>
                          <span className="truncate text-[#3E2A1E]">{row.val}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {asideSlices.map(renderHensonAsideSection)}
        </aside>

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 bg-[#F3EFEA] px-5 py-6 flex flex-col justify-start"
        >
          {isFirstPage ? (
            <header className="pb-3 shrink-0 pr-8">
              <h1
                className="text-[22px] font-extrabold uppercase leading-[1.06] tracking-wide"
                style={{ color: accent }}
              >
                {firstName}
                {lastName ? (
                  <>
                    <br />
                    {lastName}
                  </>
                ) : null}
              </h1>
              <p className="text-[9.5px] font-medium uppercase tracking-[0.24em] text-[#3E2A1E] mt-1.5">
                {doc.personal.title}
              </p>
            </header>
          ) : (
            <header className="pb-2 mb-3 border-b border-[#786557]/45 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 shrink-0"
                  style={{ backgroundColor: accent }}
                />
                <span
                  className="text-[10px] font-extrabold uppercase tracking-wide truncate"
                  style={{ color: accent }}
                >
                  {doc.personal.fullName || 'Nom Prénom'}
                </span>
                <span className="text-[7.5px] uppercase tracking-[0.16em] text-[#5C4638] truncate">
                  · {doc.personal.title}
                </span>
              </div>
              <span className="text-[7.5px] font-mono tabular-nums text-[#5C4638] shrink-0">
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}

          <div className={tight ? 'space-y-2' : 'space-y-3'}>
            {mainSlices.map(renderHensonMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 16 : EXECUTIVE BANDEAU (ATS Corporate Blanc & Bleu Marine #12395B)
     ============================================================================ */
  if (template.layout === 'executive-bandeau') {
    const contactRows = [
      { val: doc.personal.location, Icon: MapPin },
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.linkedin || doc.personal.website || '', Icon: Globe },
    ].filter((c) => Boolean(c.val?.trim()));

    const mainSlices = getPageColumnSlices(props, 'main', activeSections);

    const renderExecBar = (label: string) => (
      <div
        data-cv-sec-head="true"
        className="bg-[#EAEEF2] px-2.5 py-0.5 border-b mb-1.5"
        style={{ borderColor: accent }}
      >
        <h2
          className="text-[9.5px] font-extrabold uppercase tracking-[0.05em]"
          style={{ color: accent, fontFamily: serifHeadingFont }}
        >
          {label}
        </h2>
      </div>
    );

    const renderExecSection = (slice: ColumnSectionSlice) => {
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
              {renderExecBar(
                withContinuationTitle('Profil professionnel', slice.isContinuation)
              )}
              <div className="space-y-1.5">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-[#1F2937]"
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
              data-cv-col="main"
            >
              {renderExecBar(
                withContinuationTitle(
                  'Compétences clés & techniques',
                  slice.isContinuation
                )
              )}
              <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-[7.5px] text-[#1F2937] px-1">
                {items.map((s, idx) => (
                  <div
                    key={s.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span>•</span>
                    <span>{s.name}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        }
        case 'experiences':
        case 'internships':
        case 'volunteering': {
          const titleMap: Record<string, string> = {
            experiences: 'Expérience professionnelle',
            internships: 'Stages',
            volunteering: 'Engagement bénévole',
          };
          const rawItems =
            key === 'experiences'
              ? doc.experiences
              : key === 'internships'
                ? doc.internships
                : doc.volunteering;
          const items = sliceItemsForPage(rawItems, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderExecBar(
                withContinuationTitle(titleMap[key], slice.isContinuation)
              )}
              <div className="space-y-1.5 px-1">
                {items.map((exp, idx) => {
                  const bullets = exp.description
                    ? splitDescriptionBullets(exp.description)
                    : [];
                  return (
                    <div key={exp.id} data-cv-item={idx}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[8.5px] font-bold text-[#0F172A]">
                          {exp.role} — {exp.company}
                        </span>
                        <span className="text-[7.5px] font-mono tabular-nums text-[#475569] shrink-0">
                          {exp.period}
                        </span>
                      </div>
                      {bullets.length > 0 && (
                        <ul className="mt-0.5 space-y-0.5 text-[7.5px] text-[#334155]">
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
              {renderExecBar(
                withContinuationTitle('Formation', slice.isContinuation)
              )}
              <ul className="space-y-1 px-1 text-[7.5px] text-[#1F2937]">
                {items.map((edu, idx) => (
                  <li
                    key={edu.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span>•</span>
                    <div>
                      <span>
                        <strong>{edu.degree}</strong> | {edu.school} ({edu.year})
                      </span>
                      {edu.details && (
                        <div className="text-[7px] text-[#475569]">{edu.details}</div>
                      )}
                    </div>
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
              data-cv-col="main"
            >
              {renderExecBar(
                withContinuationTitle(
                  'Certifications professionnelles',
                  slice.isContinuation
                )
              )}
              <ul className="space-y-0.5 px-1 text-[7.5px] text-[#1F2937]">
                {items.map((c, idx) => (
                  <li
                    key={c.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span>•</span>
                    <span>
                      {c.title} — {c.issuer}
                      {c.year ? ` (${c.year})` : ''}
                    </span>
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
              data-cv-col="main"
            >
              {renderExecBar(
                withContinuationTitle('Projets stratégiques', slice.isContinuation)
              )}
              <ul className="space-y-0.5 px-1 text-[7.5px] text-[#1F2937]">
                {items.map((p, idx) => (
                  <li
                    key={p.id}
                    data-cv-item={idx}
                    className="flex items-start gap-1.5"
                  >
                    <span>•</span>
                    <span>
                      <strong>{p.title}</strong>
                      {p.role ? ` (${p.role})` : ''} : {p.description}
                    </span>
                  </li>
                ))}
              </ul>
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
              {renderExecBar(
                withContinuationTitle('Réalisations & Prix', slice.isContinuation)
              )}
              <ul className="space-y-0.5 px-1 text-[7.5px] text-[#1F2937]">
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
              {renderExecBar(
                withContinuationTitle('Publications', slice.isContinuation)
              )}
              <ul className="space-y-0.5 px-1 text-[7.5px] text-[#1F2937]">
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
              data-cv-col="main"
            >
              {renderExecBar(
                withContinuationTitle('Centres d’intérêt', slice.isContinuation)
              )}
              <div className="px-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[7.5px] text-[#334155]">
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
              data-cv-col="main"
            >
              {renderExecBar(
                withContinuationTitle('Références', slice.isContinuation)
              )}
              <div className="px-1 grid grid-cols-2 gap-3 text-[7.5px]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <strong>{r.name}</strong>
                    {r.detail ? ` — ${r.detail}` : ''}
                    {r.meta ? ` (${r.meta})` : ''}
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
              {renderExecBar(
                withContinuationTitle('Langues', slice.isContinuation)
              )}
              <div className="grid grid-cols-3 gap-x-2 gap-y-1.5 px-1 text-[7.5px] text-center">
                {items.map((l, idx) => (
                  <div
                    key={l.id}
                    data-cv-item={idx}
                    className={
                      idx % 3 !== 2 && idx !== items.length - 1
                        ? 'border-r border-[#94A3B8] pr-2'
                        : ''
                    }
                  >
                    <strong className="uppercase" style={{ color: accent }}>
                      {l.name}
                    </strong>{' '}
                    — {l.level}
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
        data-cv-col-wrap="main"
        className="flex-1 w-full bg-white text-[#111827] px-6 py-4 flex flex-col justify-start"
        style={{ fontFamily }}
        data-next-aside-top="24"
        data-next-main-top="54"
        data-bottom-safe="22"
      >
        {isFirstPage ? (
          <header className="flex items-start justify-between gap-4 pb-3 shrink-0">
            <div className="flex-1 min-w-0">
              <h1
                className="text-[22px] font-extrabold uppercase tracking-tight leading-none"
                style={{ color: accent, fontFamily: serifHeadingFont }}
              >
                {doc.personal.fullName || 'Nom Prénom'}
              </h1>
              <div className="flex items-center gap-2 my-1.5 max-w-[230px]">
                <span className="flex-1 h-px bg-[#64748B]" />
                <span className="text-[6.5px] text-[#334155]">◆</span>
                <span className="flex-1 h-px bg-[#64748B]" />
              </div>
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.08em] text-[#334155] mb-1.5">
                {doc.personal.title}
              </p>
              <div className="space-y-1">
                {contactRows.map((row, idx) => {
                  const Icon = row.Icon;
                  return (
                    <div key={idx} className="flex items-center gap-2 text-[7.5px] text-[#1F2937]">
                      <span
                        className="w-3.5 h-3.5 rounded-[2px] flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: accent }}
                      >
                        <Icon size={8} />
                      </span>
                      <span className="truncate">{row.val}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              className="w-24 h-24 rounded-full border-2 p-0.5 shrink-0 bg-white"
              style={{ borderColor: accent }}
            >
              <div className="w-full h-full rounded-full overflow-hidden">
                {renderAvatarImage('w-full h-full text-2xl', '#EAEEF2', accent)}
              </div>
            </div>
          </header>
        ) : (
          <header className="pb-2 mb-2.5 border-b flex items-center justify-between gap-2 shrink-0" style={{ borderColor: accent }}>
            <div className="min-w-0 flex items-center gap-2">
              <span
                className="text-[11px] font-extrabold uppercase tracking-tight truncate"
                style={{ color: accent, fontFamily: serifHeadingFont }}
              >
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[7.5px] font-semibold uppercase tracking-[0.08em] text-[#475569] truncate">
                · {doc.personal.title}
              </span>
            </div>
            <span className="text-[7.5px] font-mono tabular-nums text-[#475569] shrink-0">
              Page {pageNum} / {totalPages}
            </span>
          </header>
        )}

        <div className={tight ? 'space-y-2' : 'space-y-2.5'}>
          {mainSlices.map(renderExecSection)}
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 17 : ANDERSON TERRACOTTA (Blanc, Brique #C84B24 & Bandeau Contact)
     ============================================================================ */
  if (template.layout === 'anderson-terracotta') {
    const leftOrder = filterOrderedKeys(activeSections, [
      'education',
      'skills',
      'achievements',
      'certifications',
      'languages',
      'interests',
    ]);
    const rightOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'publications',
      'references',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', leftOrder);
    const mainSlices = getPageColumnSlices(props, 'main', rightOrder);

    const qrValue =
      doc.personal.website ||
      doc.personal.linkedin ||
      doc.personal.email ||
      doc.personal.fullName;

    const renderAndersonLeft = (slice: ColumnSectionSlice) => {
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
                className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#111827] mb-1.5"
              >
                {withContinuationTitle('Formation', slice.isContinuation)}
              </h3>
              <div className="space-y-2">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx} className="leading-snug">
                    <div className="text-[8px] font-extrabold uppercase text-[#1F2937]">
                      {edu.degree}
                    </div>
                    <div className="text-[7.5px] italic text-[#4B5563]">{edu.school}</div>
                    {edu.details && (
                      <p className="text-[7px] text-[#6B7280] mt-0.5">{edu.details}</p>
                    )}
                    <div
                      className="text-[7px] font-semibold font-mono tabular-nums mt-0.5"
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
                className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#111827] mb-1.5"
              >
                {withContinuationTitle('Expertise', slice.isContinuation)}
              </h3>
              <div className="space-y-1.5">
                {items.map((sk, idx) => {
                  const pct = Math.min(100, Math.max(30, sk.level * 20));
                  return (
                    <div key={sk.id} data-cv-item={idx} className="space-y-0.5">
                      <div className="text-[7.5px] font-medium text-[#1F2937] truncate">
                        {sk.name}
                      </div>
                      <div className="w-full h-[3.5px] bg-[#E5E7EB] overflow-hidden">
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
                className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#111827] mb-1.5"
              >
                {withContinuationTitle('Distinctions', slice.isContinuation)}
              </h3>
              <div className="space-y-1.5 text-[7.5px]">
                {items.map((a, idx) => (
                  <div
                    key={idx}
                    data-cv-item={idx}
                    className="leading-snug text-[#374151]"
                  >
                    <span className="font-bold text-[#111827]">• </span>
                    {a}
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
                className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#111827] mb-1"
              >
                {withContinuationTitle('Certifications', slice.isContinuation)}
              </h3>
              <div className="space-y-1 text-[7.5px] text-[#374151]">
                {items.map((c, idx) => (
                  <div key={c.id} data-cv-item={idx}>
                    <strong className="text-[#111827]">{c.title}</strong> ({c.issuer}
                    {c.year ? ` · ${c.year}` : ''})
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
                className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#111827] mb-1"
              >
                {withContinuationTitle('Langues', slice.isContinuation)}
              </h3>
              <div className="space-y-0.5 text-[7.5px] text-[#374151]">
                {items.map((l, idx) => (
                  <div key={l.id} data-cv-item={idx} className="flex justify-between">
                    <span className="font-semibold text-[#111827]">{l.name}</span>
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
              <h3
                data-cv-sec-head="true"
                className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#111827] mb-1"
              >
                {withContinuationTitle('Intérêts', slice.isContinuation)}
              </h3>
              <div className="flex flex-wrap gap-x-1.5 gap-y-0.5 text-[7.5px] text-[#4B5563]">
                {items.map((it, idx) => (
                  <span key={idx} data-cv-item={idx}>
                    {idx > 0 ? '· ' : ''}
                    {it}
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

    const renderAndersonHeader = (
      label: string,
      Icon: React.ComponentType<{ size?: number }>
    ) => (
      <div
        data-cv-sec-head="true"
        className="flex items-center gap-2 pb-1 mb-2 border-b border-[#CBD5E1]"
      >
        <span className="w-5 h-5 rounded-full border border-[#2E2E30] text-[#2E2E30] flex items-center justify-center shrink-0">
          <Icon size={10} />
        </span>
        <h2 className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#111827]">
          {label}
        </h2>
      </div>
    );

    const renderAndersonTimeline = (
      slice: ColumnSectionSlice,
      title: string,
      Icon: React.ComponentType<{ size?: number }>,
      items: {
        id: string;
        role: string;
        sub?: string;
        period?: string;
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
          {renderAndersonHeader(
            withContinuationTitle(title, slice.isContinuation),
            Icon
          )}
          <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
            {items.map((item, idx) => {
              const bullets = item.desc ? splitDescriptionBullets(item.desc) : [];
              return (
                <div
                  key={item.id}
                  data-cv-item={idx}
                  className="flex gap-2.5 items-stretch"
                >
                  <div className="w-4.5 shrink-0 flex flex-col items-center">
                    <div className="bg-[#2E2E30] text-white text-[5.5px] font-mono tabular-nums px-1 py-1.5 rounded-[1px] [writing-mode:vertical-rl] rotate-180 whitespace-nowrap leading-none">
                      {item.period || 'Actuel'}
                    </div>
                    <div className="flex-1 w-px bg-[#94A3B8] mt-1" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div
                      className="text-[8.5px] font-extrabold uppercase leading-tight"
                      style={{ color: accent }}
                    >
                      {item.role}
                    </div>
                    {item.sub && (
                      <div className="text-[7.5px] italic text-[#374151] mt-0.5">
                        {item.sub}
                      </div>
                    )}
                    {bullets.length > 0 && (
                      <ul className="mt-1 space-y-0.5 text-[7.5px] text-[#4B5563]">
                        {bullets.map((b, bi) => (
                          <li key={bi} className="flex items-start gap-1.5">
                            <span>•</span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      );
    };

    const renderAndersonRight = (slice: ColumnSectionSlice) => {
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
              {renderAndersonHeader(
                withContinuationTitle('Profil', slice.isContinuation),
                User
              )}
              <div className="space-y-1.5">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-[#4B5563]"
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
            role: e.role,
            sub: [e.company, e.location].filter(Boolean).join(' · '),
            period: e.period,
            desc: e.description,
          }));
          return renderAndersonTimeline(
            slice,
            'Expérience professionnelle',
            Briefcase,
            items
          );
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            role: e.role,
            sub: e.company,
            period: e.period,
            desc: e.description,
          }));
          return renderAndersonTimeline(slice, 'Stages', Layers, items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            role: p.title,
            sub: p.role,
            period: p.period,
            desc: p.description,
          }));
          return renderAndersonTimeline(slice, 'Projets', Sparkles, items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            role: v.role,
            sub: v.company,
            period: v.period,
            desc: v.description,
          }));
          return renderAndersonTimeline(slice, 'Bénévolat', Heart, items);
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
              {renderAndersonHeader(
                withContinuationTitle('Publications', slice.isContinuation),
                FileText
              )}
              <ul className="space-y-0.5 text-[7.5px] text-[#4B5563]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={idx}>
                    • {p}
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
              {renderAndersonHeader(
                withContinuationTitle('Références', slice.isContinuation),
                Users
              )}
              <div className="grid grid-cols-2 gap-2 text-[7.5px]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx}>
                    <div className="font-bold text-[#111827]">{r.name}</div>
                    {r.detail && <div className="text-[#4B5563]">{r.detail}</div>}
                    {r.meta && <div className="text-[#6B7280]">{r.meta}</div>}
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
        className="flex-1 w-full bg-white text-[#1F2937] flex flex-col justify-start"
        style={{ fontFamily }}
        data-next-aside-top="46"
        data-next-main-top="46"
        data-bottom-safe="20"
      >
        {isFirstPage ? (
          <header className="relative pt-4 pb-2 shrink-0">
            <div
              aria-hidden="true"
              className="absolute top-6 left-0 w-[40%] h-9"
              style={{ backgroundColor: accent }}
            />
            <div className="relative z-10 pl-6 pr-0 flex items-end gap-4">
              <div
                className={`${compact ? 'w-24 h-26' : 'w-26 h-29'} overflow-hidden bg-[#E5E7EB] shrink-0 shadow-xs ml-2`}
              >
                {renderAvatarImage(
                  'w-full h-full grayscale contrast-110 text-2xl',
                  '#2E2E30',
                  '#FFFFFF'
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                <div className="flex items-start justify-between gap-2 pr-6">
                  <div className="min-w-0">
                    <h1 className="text-[17px] font-light uppercase tracking-[0.06em] leading-none text-[#1F2937]">
                      {firstName}
                    </h1>
                    {lastName && (
                      <div className="text-[19px] font-black uppercase tracking-tight leading-none text-[#111827] mt-0.5">
                        {lastName}
                      </div>
                    )}
                    <p className="text-[7.5px] font-semibold uppercase tracking-[0.14em] text-[#4B5563] mt-1">
                      {doc.personal.title}
                    </p>
                  </div>

                  <DeterministicQrSvg
                    value={qrValue}
                    color="#1F2937"
                    className="w-11 h-11 shrink-0"
                  />
                </div>

                <div className="bg-[#2E2E30] text-white pl-3 pr-6 py-1.5 grid grid-cols-3 gap-2 text-[6.5px]">
                  {doc.personal.phone && (
                    <div className="min-w-0">
                      <div className="font-bold text-white/90">Téléphone</div>
                      <div className="truncate text-white/75">{doc.personal.phone}</div>
                    </div>
                  )}
                  {doc.personal.email && (
                    <div className="min-w-0">
                      <div className="font-bold text-white/90">E-mail</div>
                      <div className="truncate text-white/75">{doc.personal.email}</div>
                    </div>
                  )}
                  {doc.personal.location && (
                    <div className="min-w-0">
                      <div className="font-bold text-white/90">Adresse</div>
                      <div className="truncate text-white/75">{doc.personal.location}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>
        ) : (
          <header className="bg-[#2E2E30] text-white px-6 py-2 flex items-center justify-between gap-2 shrink-0 border-l-[6px]" style={{ borderColor: accent }}>
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-tight truncate">
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[7.5px] uppercase tracking-[0.14em] text-white/75 truncate">
                · {doc.personal.title}
              </span>
            </div>
            <span className="text-[7.5px] font-mono tabular-nums text-white/80 shrink-0">
              Page {pageNum} / {totalPages}
            </span>
          </header>
        )}

        <div className="flex-1 px-6 pt-2.5 pb-4 grid grid-cols-12 gap-5 min-h-0">
          <aside data-cv-col-wrap="aside" className="col-span-4 space-y-3">
            {asideSlices.map(renderAndersonLeft)}
          </aside>

          <div
            data-cv-col-wrap="main"
            className={`col-span-8 flex flex-col justify-start ${compact ? 'space-y-2' : 'space-y-3'}`}
          >
            {mainSlices.map(renderAndersonRight)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 18 : BAXTER CYAN (Cadre Cyan #00A8E8, Nuit #0F273B & Rails Verticaux)
     ============================================================================ */
  if (template.layout === 'baxter-cyan') {
    const contactRows = [
      { val: doc.personal.phone },
      { val: doc.personal.email },
      { val: doc.personal.website || doc.personal.linkedin || '' },
      { val: doc.personal.location },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'references',
      'education',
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
      'skills',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderBaxterLeftHeading = (
      label: string,
      Icon: React.ComponentType<{ size?: number }>
    ) => (
      <div
        data-cv-sec-head="true"
        className="flex items-center gap-2.5 mb-1.5 relative z-10"
      >
        <span
          className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0 shadow-xs"
          style={{ backgroundColor: accent }}
        >
          <Icon size={10} />
        </span>
        <h3 className="text-[9.5px] font-extrabold uppercase tracking-[0.06em] text-white">
          {label}
        </h3>
      </div>
    );

    const renderBaxterRightHeading = (
      label: string,
      Icon: React.ComponentType<{ size?: number }>
    ) => (
      <div
        data-cv-sec-head="true"
        className="flex items-center gap-2.5 mb-1.5 relative z-10"
      >
        <span
          className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0"
          style={{ backgroundColor: accent }}
        >
          <Icon size={10} />
        </span>
        <h2 className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#0F273B]">
          {label}
        </h2>
      </div>
    );

    const renderBaxterLeftSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (items.length === 0) return null;
          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="aside"
            >
              {renderBaxterLeftHeading(
                withContinuationTitle('Références', slice.isContinuation),
                Users
              )}
              <div className="pl-7.5 space-y-2 text-[7px] text-white/85">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={idx} className="leading-snug">
                    <div className="font-bold uppercase text-white text-[7.5px]">
                      {r.name}
                    </div>
                    {r.detail && <div>{r.detail}</div>}
                    {r.meta && <div className="text-white/65">{r.meta}</div>}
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
            >
              {renderBaxterLeftHeading(
                withContinuationTitle('Formation', slice.isContinuation),
                GraduationCap
              )}
              <div className="pl-7.5 space-y-2 text-[7.5px] text-white/90">
                {items.map((edu, idx) => (
                  <div key={edu.id} data-cv-item={idx} className="leading-snug">
                    <div className="font-extrabold uppercase text-white">
                      {edu.school}
                    </div>
                    <div className="text-[7px] text-white/80">{edu.degree}</div>
                    <div
                      className="text-[7px] font-mono tabular-nums"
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
            >
              {renderBaxterLeftHeading(
                withContinuationTitle('Langues', slice.isContinuation),
                Globe
              )}
              <div className="pl-7.5 space-y-1 text-[7.5px] text-white/90">
                {items.map((l, idx) => (
                  <div
                    key={l.id}
                    data-cv-item={idx}
                    className="flex justify-between gap-2"
                  >
                    <span className="font-bold">{l.name}</span>
                    <span style={{ color: accent }}>{l.level}</span>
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
              {renderBaxterLeftHeading(
                withContinuationTitle('Certifications', slice.isContinuation),
                Award
              )}
              <div className="pl-7.5 space-y-1 text-[7px] text-white/85">
                {items.map((c, idx) => (
                  <div key={c.id} data-cv-item={idx}>
                    • {c.title}
                    {c.issuer ? ` (${c.issuer})` : ''}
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
              {renderBaxterLeftHeading(
                withContinuationTitle('Intérêts', slice.isContinuation),
                Heart
              )}
              <div className="pl-7.5 flex flex-wrap gap-x-1.5 gap-y-0.5 text-[7px] text-white/80">
                {items.map((it, idx) => (
                  <span key={idx} data-cv-item={idx}>
                    {idx > 0 ? '· ' : ''}
                    {it}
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

    const renderBaxterRightSection = (slice: ColumnSectionSlice) => {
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
              {renderBaxterRightHeading(
                withContinuationTitle('À propos', slice.isContinuation),
                User
              )}
              <div className="pl-7.5 space-y-1.5">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-[#475569]"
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
          const headingMap: Record<
            string,
            { label: string; Icon: React.ComponentType<{ size?: number }> }
          > = {
            experiences: { label: 'Expérience professionnelle', Icon: Briefcase },
            internships: { label: 'Stages', Icon: Layers },
            projects: { label: 'Projets', Icon: Sparkles },
            volunteering: { label: 'Bénévolat', Icon: Heart },
          };
          const rawItems =
            key === 'experiences'
              ? doc.experiences.map((e) => ({
                  id: e.id,
                  title: e.role,
                  sub: [e.company, e.location].filter(Boolean).join(' / '),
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
                      sub: p.role,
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

          const items = sliceItemsForPage(rawItems, slice);
          if (items.length === 0) return null;

          return (
            <section
              key={`${key}-${slice.startIndex}`}
              data-cv-sec={key}
              data-cv-col="main"
            >
              {renderBaxterRightHeading(
                withContinuationTitle(headingMap[key].label, slice.isContinuation),
                headingMap[key].Icon
              )}
              <div className="pl-7.5 space-y-2">
                {items.map((item, idx) => (
                  <div key={item.id} data-cv-item={idx} className="relative">
                    {/* Rail at left-[29.5px] inside px-5 (20px) + pl-7.5 (30px = 50px). -left-[24px] + 4px radius = exact 30px center */}
                    <span
                      className="w-2 h-2 rounded-full border-[1.5px] bg-white absolute -left-[24px] top-1"
                      style={{ borderColor: accent }}
                    />
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[8.5px] font-extrabold uppercase text-[#0F273B]">
                        {item.title}
                      </span>
                      {item.period && (
                        <span
                          className="text-[7px] font-bold font-mono tabular-nums shrink-0"
                          style={{ color: accent }}
                        >
                          {item.period}
                        </span>
                      )}
                    </div>
                    {item.sub && (
                      <div className="text-[7.5px] italic text-[#475569]">
                        {item.sub}
                      </div>
                    )}
                    {item.desc && (
                      <p className="text-[7px] leading-relaxed text-[#64748B] mt-0.5">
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
              {renderBaxterRightHeading(
                withContinuationTitle('Distinctions', slice.isContinuation),
                Trophy
              )}
              <ul className="pl-7.5 space-y-0.5 text-[7.5px] text-[#475569]">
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
              {renderBaxterRightHeading(
                withContinuationTitle('Publications', slice.isContinuation),
                FileText
              )}
              <ul className="pl-7.5 space-y-0.5 text-[7.5px] text-[#475569]">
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
              {renderBaxterRightHeading(
                withContinuationTitle('Compétences', slice.isContinuation),
                Sparkles
              )}
              <div className="pl-7.5 grid grid-cols-2 gap-x-5 gap-y-1.5">
                {items.map((sk, idx) => {
                  const pct = Math.min(100, Math.max(30, sk.level * 20));
                  return (
                    <div
                      key={sk.id}
                      data-cv-item={idx}
                      className="flex items-center gap-2"
                    >
                      <span className="text-[7.5px] font-semibold text-[#1E293B] truncate flex-1">
                        {sk.name}
                      </span>
                      <div className="w-16 h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden shrink-0">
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
        className="flex-1 w-full bg-white text-[#1E293B] flex border-[5px]"
        style={{ fontFamily, borderColor: accent }}
        data-next-aside-top="24"
        data-next-main-top="58"
        data-bottom-safe="24"
      >
        <aside
          data-cv-col-wrap="aside"
          className="w-[36%] shrink-0 bg-[#0F273B] text-white relative flex flex-col justify-start pb-5 self-stretch"
        >
          {isFirstPage && (
            <div className="relative h-32 w-full overflow-hidden flex items-center justify-center shrink-0">
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  backgroundColor: accent,
                  clipPath: 'polygon(0 0, 56% 0, 100% 100%, 0 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[#0F273B]"
                style={{
                  clipPath: 'polygon(0 52%, 100% 100%, 0 100%)',
                }}
              />
              <div className="relative z-10 w-24 h-24 rounded-full border-[3px] border-white p-0.5 bg-white shadow-sm">
                <div className="w-full h-full rounded-full overflow-hidden">
                  {renderAvatarImage('w-full h-full text-2xl', '#163459', '#FFFFFF')}
                </div>
              </div>
            </div>
          )}

          <div className={`relative px-4 ${isFirstPage ? 'pt-2' : 'pt-4'} flex-1`}>
            <span
              aria-hidden="true"
              className="absolute left-[26px] top-3 bottom-2 w-px bg-white/25"
            />
            <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
              {isFirstPage && contactRows.length > 0 && (
                <section>
                  {renderBaxterLeftHeading('Contact', Phone)}
                  <div className="pl-7.5 space-y-1 text-[7px] text-white/90">
                    {contactRows.map((row, idx) => (
                      <div key={idx} className="truncate">
                        {row.val}
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {asideSlices.map(renderBaxterLeftSection)}
            </div>
          </div>
        </aside>

        <div
          data-cv-col-wrap="main"
          className="flex-1 min-w-0 bg-white flex flex-col justify-start self-stretch"
        >
          {isFirstPage ? (
            <header className="bg-[#F1F5F9] px-5 py-4 mt-4 text-center shrink-0">
              <h1 className="text-[19px] font-black uppercase tracking-tight leading-none">
                <span className="text-[#0F273B]">{firstName} </span>
                {lastName && <span style={{ color: accent }}>{lastName}</span>}
              </h1>
              <p className="text-[8.5px] font-medium uppercase tracking-[0.16em] text-[#64748B] mt-1">
                {doc.personal.title}
              </p>
            </header>
          ) : (
            <header className="bg-[#F1F5F9] px-5 py-2.5 flex items-center justify-between gap-2 shrink-0 border-b border-[#E2E8F0]">
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-tight text-[#0F273B] truncate">
                  {doc.personal.fullName || 'Nom Prénom'}
                </span>
                <span className="text-[7.5px] uppercase tracking-[0.12em] text-[#64748B] truncate">
                  · {doc.personal.title}
                </span>
              </div>
              <span
                className="text-[7.5px] font-mono font-bold tabular-nums shrink-0"
                style={{ color: accent }}
              >
                Page {pageNum} / {totalPages}
              </span>
            </header>
          )}

          <div className="relative px-5 py-4 flex-1">
            <span
              aria-hidden="true"
              className="absolute left-[29.5px] top-6 bottom-4 w-px bg-[#CBD5E1]"
            />
            <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
              {mainSlices.map(renderBaxterRightSection)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 19 : SALEH SLATE (Bandeau Anthracite #454545 & Sidebar Perle #EFEFEF)
     ============================================================================ */
  if (template.layout === 'saleh-slate') {
    const contactRows = [
      { val: doc.personal.phone, Icon: Phone },
      { val: doc.personal.email, Icon: Mail },
      { val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
      { val: doc.personal.location, Icon: MapPin },
    ].filter((c) => Boolean(c.val?.trim()));

    const asideOrder = filterOrderedKeys(activeSections, [
      'skills',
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
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderSalehLeftSection = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      const titleMap: Record<string, string> = {
        skills: 'Compétences',
        education: 'Formation',
        languages: 'Langues',
        certifications: 'Certifications',
        interests: 'Centres d’intérêt',
        references: 'Références',
      };

      let body: React.ReactNode = null;
      if (key === 'skills') {
        const items = sliceItemsForPage(doc.skills, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="space-y-1 text-[7.5px] text-[#374151]">
            {items.map((sk, idx) => (
              <li
                key={sk.id}
                data-cv-item={idx}
                className="flex items-start gap-1.5"
              >
                <span>•</span>
                <span>{sk.name}</span>
              </li>
            ))}
          </ul>
        );
      } else if (key === 'education') {
        const items = sliceItemsForPage(doc.education, slice);
        if (items.length === 0) return null;
        body = (
          <div className="space-y-1.5 text-[7.5px] text-[#374151]">
            {items.map((edu, idx) => (
              <div key={edu.id} data-cv-item={idx}>
                <div className="font-extrabold text-[#111827]">{edu.degree}</div>
                <div>{edu.school}</div>
                <div className="text-[7px] font-mono tabular-nums text-[#6B7280]">
                  {edu.year}
                </div>
              </div>
            ))}
          </div>
        );
      } else if (key === 'languages') {
        const items = sliceItemsForPage(doc.languages, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="space-y-1 text-[7.5px] text-[#374151]">
            {items.map((l, idx) => (
              <li
                key={l.id}
                data-cv-item={idx}
                className="flex items-start gap-1.5"
              >
                <span>•</span>
                <span>
                  <strong className="text-[#111827]">{l.name}</strong> | {l.level}
                </span>
              </li>
            ))}
          </ul>
        );
      } else if (key === 'certifications') {
        const items = sliceItemsForPage(doc.certifications, slice);
        if (items.length === 0) return null;
        body = (
          <ul className="space-y-1 text-[7.5px] text-[#374151]">
            {items.map((c, idx) => (
              <li key={c.id} data-cv-item={idx}>
                • {c.title}
                {c.issuer ? ` (${c.issuer})` : ''}
              </li>
            ))}
          </ul>
        );
      } else if (key === 'interests') {
        const items = sliceItemsForPage(cleanInterests, slice);
        if (items.length === 0) return null;
        body = (
          <div className="flex flex-wrap gap-x-1.5 gap-y-0.5 text-[7.5px] text-[#4B5563]">
            {items.map((it, idx) => (
              <span key={idx} data-cv-item={idx}>
                {idx > 0 ? '· ' : ''}
                {it}
              </span>
            ))}
          </div>
        );
      } else if (key === 'references') {
        const items = sliceItemsForPage(refs, slice);
        if (items.length === 0) return null;
        body = (
          <div className="space-y-1 text-[7.5px]">
            {items.map((r, idx) => (
              <div key={idx} data-cv-item={idx}>
                <div className="font-bold text-[#111827]">{r.name}</div>
                {r.detail && <div className="text-[#4B5563]">{r.detail}</div>}
                {r.meta && <div className="text-[#6B7280]">{r.meta}</div>}
              </div>
            ))}
          </div>
        );
      }

      if (!body) return null;

      return (
        <section
          key={`${key}-${slice.startIndex}`}
          data-cv-sec={key}
          data-cv-col="aside"
        >
          <h3
            data-cv-sec-head="true"
            className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#333333] pb-1 mb-1.5 border-b border-[#CBD5E1]"
          >
            {withContinuationTitle(titleMap[key] || key, slice.isContinuation)}
          </h3>
          {body}
        </section>
      );
    };

    const renderSalehTimeline = (
      slice: ColumnSectionSlice,
      title: string,
      items: {
        id: string;
        role: string;
        meta?: string;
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
          <h2
            data-cv-sec-head="true"
            className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#333333] pb-1 mb-2 border-b border-[#CBD5E1]"
          >
            {withContinuationTitle(title, slice.isContinuation)}
          </h2>
          <div className="border-l border-[#CBD5E1] pl-3.5 space-y-2.5 ml-1">
            {items.map((item, idx) => {
              const bullets = item.desc ? splitDescriptionBullets(item.desc) : [];
              return (
                <div key={item.id} data-cv-item={idx} className="relative">
                  <span
                    className="w-2 h-2 rounded-full absolute -left-[18.5px] top-1"
                    style={{ backgroundColor: accent }}
                  />
                  <div className="text-[9px] font-bold text-[#1F2937]">{item.role}</div>
                  {item.meta && (
                    <div className="text-[7.5px] text-[#4B5563] font-mono tabular-nums pb-1 mb-1 border-b border-[#E5E7EB]">
                      {item.meta}
                    </div>
                  )}
                  {bullets.length > 0 && (
                    <ul className="space-y-0.5 text-[7.5px] text-[#4B5563]">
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

    const renderSalehMainSection = (slice: ColumnSectionSlice) => {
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
              <h2
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#333333] pb-1 mb-2 border-b border-[#CBD5E1]"
              >
                {withContinuationTitle('À propos', slice.isContinuation)}
              </h2>
              <div className="space-y-1.5">
                {items.map((para, idx) => (
                  <p
                    key={idx}
                    data-cv-item={idx}
                    className="text-[7.5px] leading-relaxed text-[#4B5563]"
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
            role: e.role,
            meta: [e.company, e.period].filter(Boolean).join('  |  '),
            desc: e.description,
          }));
          return renderSalehTimeline(slice, 'Expérience professionnelle', items);
        }
        case 'internships': {
          const items = sliceItemsForPage(doc.internships, slice).map((e) => ({
            id: e.id,
            role: e.role,
            meta: [e.company, e.period].filter(Boolean).join('  |  '),
            desc: e.description,
          }));
          return renderSalehTimeline(slice, 'Stages', items);
        }
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice).map((p) => ({
            id: p.id,
            role: p.title,
            meta: [p.role, p.period].filter(Boolean).join('  |  '),
            desc: p.description,
          }));
          return renderSalehTimeline(slice, 'Projets', items);
        }
        case 'volunteering': {
          const items = sliceItemsForPage(doc.volunteering, slice).map((v) => ({
            id: v.id,
            role: v.role,
            meta: [v.company, v.period].filter(Boolean).join('  |  '),
            desc: v.description,
          }));
          return renderSalehTimeline(slice, 'Bénévolat', items);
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
              <h2
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#333333] pb-1 mb-1.5 border-b border-[#CBD5E1]"
              >
                {withContinuationTitle('Réalisations', slice.isContinuation)}
              </h2>
              <ul className="space-y-0.5 text-[7.5px] text-[#4B5563]">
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
              <h2
                data-cv-sec-head="true"
                className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#333333] pb-1 mb-1.5 border-b border-[#CBD5E1]"
              >
                {withContinuationTitle('Publications', slice.isContinuation)}
              </h2>
              <ul className="space-y-0.5 text-[7.5px] text-[#4B5563]">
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

    return (
      <div
        className="flex-1 w-full bg-white text-[#1F2937] flex flex-col relative"
        style={{ fontFamily }}
        data-next-aside-top="52"
        data-next-main-top="52"
        data-bottom-safe="22"
      >
        {isFirstPage ? (
          <header
            className="h-[100px] text-white flex items-center px-6 relative shrink-0"
            style={{ backgroundColor: accent }}
          >
            <div className="w-[36%] shrink-0" />
            <div className="flex-1 min-w-0 pl-2">
              <h1 className="text-[22px] font-extrabold uppercase tracking-wide leading-none text-white">
                {doc.personal.fullName || 'Nom Prénom'}
              </h1>
              <div className="h-px bg-white/75 my-2 w-full" />
              <p className="text-[9.5px] font-medium tracking-[0.2em] uppercase text-white/90">
                {doc.personal.title}
              </p>
            </div>

            <div
              className={`absolute left-7 top-4 z-20 ${compact ? 'w-24 h-24' : 'w-27 h-27'} rounded-full overflow-hidden border-[3px] shadow-md bg-[#E5E7EB]`}
              style={{ borderColor: accent }}
            >
              {renderAvatarImage(
                'w-full h-full grayscale contrast-110 text-2xl',
                '#454545',
                '#FFFFFF'
              )}
            </div>
          </header>
        ) : (
          <header
            className="h-[34px] text-white flex items-center justify-between px-6 shrink-0"
            style={{ backgroundColor: accent }}
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wide text-white truncate">
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[7.5px] tracking-[0.16em] uppercase text-white/80 truncate">
                · {doc.personal.title}
              </span>
            </div>
            <span className="text-[7.5px] font-mono tabular-nums text-white/85 shrink-0">
              Page {pageNum} / {totalPages}
            </span>
          </header>
        )}

        <div className="flex-1 flex min-h-0">
          <aside
            data-cv-col-wrap="aside"
            className={`w-[36%] shrink-0 bg-[#EFEFEF] px-5 ${isFirstPage ? 'pt-9' : 'pt-4'} pb-4 flex flex-col justify-start gap-3 self-stretch`}
          >
            {isFirstPage && contactRows.length > 0 && (
              <section>
                <h3 className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#333333] pb-1 mb-1.5 border-b border-[#CBD5E1]">
                  Contact
                </h3>
                <div className="space-y-1.5">
                  {contactRows.map((row, idx) => {
                    const Icon = row.Icon;
                    return (
                      <div key={idx} className="flex items-center gap-2 text-[7.5px] min-w-0">
                        <span className="w-4 h-4 rounded-full border border-[#454545] text-[#454545] flex items-center justify-center shrink-0">
                          <Icon size={8.5} />
                        </span>
                        <span className="truncate text-[#374151]">{row.val}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {asideSlices.map(renderSalehLeftSection)}
          </aside>

          <div
            data-cv-col-wrap="main"
            className={`flex-1 min-w-0 bg-white px-5 ${isFirstPage ? 'py-5' : 'pt-4 pb-5'} flex flex-col justify-start ${compact ? 'space-y-2.5' : 'space-y-3'}`}
          >
            {mainSlices.map(renderSalehMainSection)}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 20 : MORGAN ROYAL (Blanc Pur & Bleu Royal #0B3C74 ATS)
     ============================================================================ */
  if (template.layout === 'morgan-royal') {
    const contactPairs = [
      { label: 'Adresse :', val: doc.personal.location },
      { label: 'Téléphone :', val: doc.personal.phone },
      { label: 'E-mail :', val: doc.personal.email },
      {
        label: 'Site web :',
        val: doc.personal.website || doc.personal.linkedin || '',
      },
    ].filter((c) => Boolean(c.val?.trim()));

    const renderMorganTitle = (label: string) => (
      <h2
        data-cv-sec-head="true"
        className="text-[10px] font-extrabold uppercase tracking-[0.04em] pb-0.5 mb-1.5 border-b-[1.5px]"
        style={{ color: accent, borderColor: accent }}
      >
        {label}
      </h2>
    );

    const secondaryParts: { label: string; text: string }[] = [];
    if (activeSections.includes('skills') && doc.skills.length > 0) {
      secondaryParts.push({
        label: 'Compétences techniques',
        text: doc.skills.map((s) => s.name).join(', '),
      });
    }
    if (activeSections.includes('languages') && doc.languages.length > 0) {
      secondaryParts.push({
        label: 'Langues',
        text: doc.languages.map((l) => `${l.name} (${l.level})`).join(', '),
      });
    }
    if (
      activeSections.includes('certifications') &&
      doc.certifications.length > 0
    ) {
      secondaryParts.push({
        label: 'Certifications',
        text: doc.certifications
          .map((c) => `${c.title} (${c.issuer}${c.year ? ` · ${c.year}` : ''})`)
          .join(', '),
      });
    }
    if (
      activeSections.includes('achievements') &&
      cleanAchievements.length > 0
    ) {
      secondaryParts.push({
        label: 'Distinctions',
        text: cleanAchievements.join(' · '),
      });
    }
    if (
      activeSections.includes('publications') &&
      cleanPublications.length > 0
    ) {
      secondaryParts.push({
        label: 'Publications',
        text: cleanPublications.join(' · '),
      });
    }
    if (activeSections.includes('interests') && cleanInterests.length > 0) {
      secondaryParts.push({
        label: 'Centres d’intérêt',
        text: cleanInterests.join(', '),
      });
    }
    if (activeSections.includes('references') && refs.length > 0) {
      secondaryParts.push({
        label: 'Références',
        text: refs
          .map((r) => `${r.name}${r.detail ? ` (${r.detail})` : ''}`)
          .join(' · '),
      });
    }

    const mainNarrativeKeys = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'education',
    ]);

    const defaultMainOrder: string[] = [
      ...mainNarrativeKeys,
      ...(secondaryParts.length > 0 ? ['morgan-secondary'] : []),
    ];

    const mainSlices = getPageColumnSlices(props, 'main', defaultMainOrder);

    return (
      <div
        data-cv-col-wrap="main"
        className="flex-1 w-full bg-white text-[#111827] px-6 py-5 flex flex-col justify-start"
        style={{ fontFamily }}
        data-next-aside-top="24"
        data-next-main-top="58"
        data-bottom-safe="22"
      >
        {isFirstPage ? (
          <header className="flex items-start gap-4 pb-3 shrink-0">
            <div
              className={`${compact ? 'w-20 h-22' : 'w-22 h-24'} rounded-[6px] overflow-hidden border border-[#E2E8F0] shrink-0`}
            >
              {renderAvatarImage('w-full h-full text-xl', accent, '#FFFFFF')}
            </div>

            <div className="flex-1 min-w-0 pt-0.5">
              <h1
                className="text-[20px] font-extrabold uppercase tracking-wide leading-tight"
                style={{ color: accent }}
              >
                {doc.personal.fullName || 'Nom Prénom'}
              </h1>
              <p className="text-[8.5px] font-semibold text-[#475569] mb-1.5">
                {doc.personal.title}
              </p>
              <div className="grid grid-cols-[62px_1fr] gap-y-0.5 gap-x-2 text-[7.5px]">
                {contactPairs.map((pair) => (
                  <React.Fragment key={pair.label}>
                    <span className="font-bold text-[#111827]">{pair.label}</span>
                    <span className="text-[#334155] truncate">{pair.val}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </header>
        ) : (
          <header
            className="pb-2 mb-2.5 border-b-[1.5px] flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: accent }}
          >
            <div className="min-w-0 flex items-center gap-2">
              <span
                className="text-[11px] font-extrabold uppercase tracking-wide truncate"
                style={{ color: accent }}
              >
                {doc.personal.fullName || 'Nom Prénom'}
              </span>
              <span className="text-[7.5px] font-semibold text-[#475569] truncate">
                · {doc.personal.title}
              </span>
            </div>
            <span className="text-[7.5px] font-mono tabular-nums text-[#475569] shrink-0">
              Page {pageNum} / {totalPages}
            </span>
          </header>
        )}

        <div className={tight ? 'space-y-2' : 'space-y-2.5'}>
          {mainSlices.map((slice) => {
            const key = slice.id;
            if (key === 'profile') {
              const items = sliceItemsForPage(summaryParagraphs, slice);
              if (items.length === 0) return null;
              return (
                <section
                  key={`${key}-${slice.startIndex}`}
                  data-cv-sec={key}
                  data-cv-col="main"
                >
                  {renderMorganTitle(
                    withContinuationTitle('Résumé', slice.isContinuation)
                  )}
                  <div className="space-y-1.5">
                    {items.map((para, idx) => (
                      <p
                        key={idx}
                        data-cv-item={idx}
                        className="text-[7.5px] leading-relaxed text-[#334155]"
                      >
                        {para}
                      </p>
                    ))}
                  </div>
                </section>
              );
            }
            if (
              key === 'experiences' ||
              key === 'internships' ||
              key === 'volunteering'
            ) {
              const titleMap: Record<string, string> = {
                experiences: 'Expérience professionnelle',
                internships: 'Stages',
                volunteering: 'Engagement bénévole',
              };
              const rawList =
                key === 'experiences'
                  ? doc.experiences
                  : key === 'internships'
                    ? doc.internships
                    : doc.volunteering;
              const list = sliceItemsForPage(rawList, slice);
              if (list.length === 0) return null;
              return (
                <section
                  key={`${key}-${slice.startIndex}`}
                  data-cv-sec={key}
                  data-cv-col="main"
                >
                  {renderMorganTitle(
                    withContinuationTitle(titleMap[key], slice.isContinuation)
                  )}
                  <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
                    {list.map((exp, idx) => {
                      const bullets = exp.description
                        ? splitDescriptionBullets(exp.description)
                        : [];
                      return (
                        <div key={exp.id} data-cv-item={idx}>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-[8.5px] font-bold text-[#111827]">
                              {exp.role}, {exp.company}
                            </span>
                            <span className="text-[7.5px] font-semibold font-mono tabular-nums text-[#334155] shrink-0">
                              {exp.period}
                            </span>
                          </div>
                          {bullets.length > 0 && (
                            <ul className="mt-0.5 space-y-0.5 text-[7.5px] text-[#334155] pl-1">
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
            }
            if (key === 'projects') {
              const items = sliceItemsForPage(doc.projects, slice);
              if (items.length === 0) return null;
              return (
                <section
                  key={`${key}-${slice.startIndex}`}
                  data-cv-sec={key}
                  data-cv-col="main"
                >
                  {renderMorganTitle(
                    withContinuationTitle('Projets clés', slice.isContinuation)
                  )}
                  <div className="space-y-1.5">
                    {items.map((p, idx) => (
                      <div key={p.id} data-cv-item={idx}>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[8.5px] font-bold text-[#111827]">
                            {p.title}
                            {p.role ? ` — ${p.role}` : ''}
                          </span>
                          {p.period && (
                            <span className="text-[7.5px] font-semibold font-mono tabular-nums text-[#334155] shrink-0">
                              {p.period}
                            </span>
                          )}
                        </div>
                        {p.description && (
                          <p className="text-[7.5px] text-[#334155] pl-1">
                            • {p.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            }
            if (key === 'education') {
              const items = sliceItemsForPage(doc.education, slice);
              if (items.length === 0) return null;
              return (
                <section
                  key={`${key}-${slice.startIndex}`}
                  data-cv-sec={key}
                  data-cv-col="main"
                >
                  {renderMorganTitle(
                    withContinuationTitle('Formation', slice.isContinuation)
                  )}
                  <div className="space-y-1.5">
                    {items.map((edu, idx) => (
                      <div key={edu.id} data-cv-item={idx}>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[8.5px] font-bold text-[#111827]">
                            {edu.degree}
                          </span>
                          <span className="text-[7.5px] font-semibold font-mono tabular-nums text-[#334155] shrink-0">
                            {edu.year}
                          </span>
                        </div>
                        <div className="text-[7.5px] text-[#334155]">{edu.school}</div>
                        {edu.details && (
                          <p className="text-[7px] text-[#475569] pl-1">
                            • {edu.details}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            }
            if (key === 'morgan-secondary') {
              const items = sliceItemsForPage(secondaryParts, slice);
              if (items.length === 0) return null;
              return (
                <section
                  key={`morgan-secondary-${slice.startIndex}`}
                  data-cv-sec="morgan-secondary"
                  data-cv-col="main"
                >
                  {renderMorganTitle(
                    withContinuationTitle(
                      'Informations complémentaires',
                      slice.isContinuation
                    )
                  )}
                  <ul className="space-y-0.5 text-[7.5px] text-[#334155] pl-1">
                    {items.map((part, idx) => (
                      <li
                        key={part.label}
                        data-cv-item={idx}
                        className="flex items-start gap-1.5"
                      >
                        <span>•</span>
                        <span>
                          <strong className="text-[#111827]">{part.label} :</strong>{' '}
                          {part.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            }
            return null;
          })}
        </div>
      </div>
    );
  }

  return null;
}
