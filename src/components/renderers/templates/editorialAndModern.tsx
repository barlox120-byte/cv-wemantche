import React from 'react';
import {
  BookOpen,
  Camera,
  CheckSquare,
  Compass,
  Dumbbell,
  Globe,
  Home,
  Mail,
  MapPin,
  Music,
  PenTool,
  Phone,
  UtensilsCrossed,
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

function parseSkillPercent(level: string | number | undefined, idx: number): number {
  if (typeof level === 'number' && Number.isFinite(level)) {
    if (level >= 1 && level <= 5) return Math.min(100, Math.round(level * 20));
    if (level >= 10 && level <= 100) return Math.round(level);
  }
  const raw = String(level ?? '').trim();
  const num = raw.match(/(\d{2,3})\s*%?/);
  if (num) {
    const val = Number(num[1]);
    if (val >= 10 && val <= 100) return val;
    if (val >= 1 && val <= 5) return Math.min(100, val * 20);
  }
  const low = raw.toLowerCase();
  if (
    low.includes('expert') ||
    low.includes('maîtrise') ||
    low.includes('maitrise') ||
    low.includes('natif') ||
    low.includes('senior')
  ) {
    return 94;
  }
  if (
    low.includes('avancé') ||
    low.includes('avance') ||
    low.includes('confirmé') ||
    low.includes('confirme') ||
    low.includes('élevé')
  ) {
    return 86;
  }
  if (low.includes('intermédiaire') || low.includes('intermediaire') || low.includes('solide')) {
    return 74;
  }
  if (low.includes('notions') || low.includes('débutant') || low.includes('debutant')) {
    return 52;
  }
  return [92, 86, 80, 74, 88, 76][idx % 6];
}

function getInterestLucideIcon(label: string, idx: number) {
  const low = label.toLowerCase();
  if (low.includes('lectur') || low.includes('livr') || low.includes('read')) return BookOpen;
  if (low.includes('dessin') || low.includes('art') || low.includes('design') || low.includes('écri')) {
    return PenTool;
  }
  if (low.includes('voyag') || low.includes('randon') || low.includes('travel') || low.includes('explor')) {
    return Compass;
  }
  if (low.includes('cuisin') || low.includes('gastro') || low.includes('cook')) return UtensilsCrossed;
  if (low.includes('musiq') || low.includes('chant') || low.includes('music')) return Music;
  if (low.includes('photo') || low.includes('ciné') || low.includes('vidé')) return Camera;
  if (low.includes('sport') || low.includes('fit') || low.includes('natat') || low.includes('judo')) {
    return Dumbbell;
  }
  return [BookOpen, PenTool, Compass, UtensilsCrossed, Music, Camera, Dumbbell, Globe][idx % 8];
}

function formatNameUpper(fullName: string): { first: string; rest: string } {
  const clean = (fullName || 'Nom Prénom').trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return { first: clean, rest: '' };
  return { first: parts[0], rest: parts.slice(1).join(' ') };
}

function getContrastInk(hex: string, fallback = '#141414'): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#141414' : '#FFFFFF';
}

export function renderEditorialAndModernTemplate(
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
  const nameSplit = formatNameUpper(doc.personal.fullName);

  const contactItems = [
    { key: 'phone', label: 'Tél', val: doc.personal.phone, Icon: Phone },
    { key: 'email', label: 'E-mail', val: doc.personal.email, Icon: Mail },
    { key: 'web', label: 'Site', val: doc.personal.website || doc.personal.linkedin || '', Icon: Globe },
    { key: 'loc', label: 'Adresse', val: doc.personal.location, Icon: MapPin },
  ].filter((c) => Boolean(c.val?.trim()));

  /* ============================================================================
     MODÈLE 21 : EXPRESSO ÉDITORIAL (Expresso #2C1913, Bronze #B59A7C, Frise)
     ============================================================================ */
  if (template.layout === 'espresso-editorial') {
    const espresso = '#2C1913';
    const bronze = accent || '#B59A7C';
    const asideOrder = filterOrderedKeys(activeSections, [
      'education',
      'skills',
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

    const renderAsideHeading = (label: string) => (
      <h3
        data-cv-sec-head="true"
        className="text-[11px] font-extrabold uppercase tracking-[0.09em] mb-2"
        style={{ color: bronze }}
      >
        {label}
      </h3>
    );

    const renderMainHeading = (label: string) => (
      <div data-cv-sec-head="true" className="flex items-center gap-2.5 mb-2">
        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-[#1F1512] whitespace-nowrap">
          {label}
        </h3>
        <div className="h-[1px] flex-1" style={{ backgroundColor: bronze, opacity: 0.7 }} />
      </div>
    );

    const renderEspressoAside = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside" className="pb-3 border-b border-white/10">
              {renderAsideHeading(withContinuationTitle('Formation', slice.isContinuation))}
              <div className="space-y-2.5">
                {items.map((edu, idx) => (
                  <div key={edu.id || idx} data-cv-item={slice.startIndex + idx} className="text-white">
                    <div className="flex items-start gap-1.5">
                      <span className="mt-[4px] w-1 h-1 rounded-full bg-white shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[9.5px] font-bold uppercase leading-tight tracking-[0.02em]">
                          {edu.degree}
                        </p>
                        <div className="flex items-baseline justify-between gap-2 mt-0.5">
                          <span className="text-[8.5px] text-white/80 leading-snug">{edu.school}</span>
                          {edu.year && (
                            <span className="text-[7.5px] italic text-white/70 whitespace-nowrap shrink-0">
                              {edu.year}
                            </span>
                          )}
                        </div>
                        {edu.details && (
                          <p className="text-[7.5px] text-white/65 leading-snug mt-0.5">{edu.details}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside" className="pb-3 border-b border-white/10">
              {renderAsideHeading(withContinuationTitle('Compétences', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((sk, idx) => {
                  const pct = parseSkillPercent(sk.level, slice.startIndex + idx);
                  return (
                    <div key={sk.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full bg-white/80 shrink-0" />
                      <span className="text-[8.5px] text-white/90 truncate flex-1">{sk.name}</span>
                      <div className="w-[48px] h-[4px] rounded-full bg-white overflow-hidden shrink-0">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: bronze }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside" className="pb-3 border-b border-white/10">
              {renderAsideHeading(withContinuationTitle('Langues', slice.isContinuation))}
              <div className="space-y-2">
                {items.map((lang, idx) => {
                  const pct = parseLanguagePercent(lang.level, slice.startIndex + idx);
                  return (
                    <div key={lang.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-center justify-between gap-2">
                      <span className="text-[8.8px] text-white/95 truncate max-w-[66px]">{lang.name}</span>
                      <div className="flex-1 h-[5.5px] rounded-full bg-white overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: bronze }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside" className="pb-3 border-b border-white/10">
              {renderAsideHeading(withContinuationTitle('Certifications', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((cert, idx) => (
                  <div key={cert.id || idx} data-cv-item={slice.startIndex + idx} className="text-white">
                    <p className="text-[8.5px] font-semibold leading-tight">{cert.title}</p>
                    <p className="text-[7.5px] text-white/70">
                      {[cert.issuer, cert.year].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside" className="pb-2">
              {renderAsideHeading(withContinuationTitle('Centres d’intérêt', slice.isContinuation))}
              <ul className="space-y-1">
                {items.map((item, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="flex items-center gap-1.5 text-[8.5px] text-white/85">
                    <span className="w-1 h-1 rounded-full shrink-0" style={{ backgroundColor: bronze }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderAsideHeading(withContinuationTitle('Références', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={slice.startIndex + idx} className="text-white">
                    <p className="text-[8.5px] font-semibold leading-tight">{r.name}</p>
                    {r.detail && <p className="text-[7.5px] text-white/75">{r.detail}</p>}
                    {r.meta && <p className="text-[7px] text-white/60">{r.meta}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        default:
          return null;
      }
    };

    const renderTimelineList = (
      key: CVSectionKey,
      title: string,
      entries: { id?: string; role: string; company: string; period: string; description: string }[],
      slice: ColumnSectionSlice
    ) => {
      const items = sliceItemsForPage(entries, slice);
      if (!items.length) return null;
      return (
        <div key={key} data-cv-sec={key} data-cv-col="main">
          {renderMainHeading(withContinuationTitle(title, slice.isContinuation))}
          <div className="relative pl-4">
            <div
              className="absolute left-[3px] top-[6px] bottom-[4px] w-[1px]"
              style={{ backgroundColor: '#D6C7B7' }}
            />
            <div className={tight ? 'space-y-2.5' : 'space-y-3.5'}>
              {items.map((item, idx) => {
                const bullets = splitDescriptionBullets(item.description);
                return (
                  <div key={item.id || idx} data-cv-item={slice.startIndex + idx} className="relative">
                    <span
                      className="absolute -left-[15.5px] top-[3.5px] w-[6px] h-[6px] rounded-full ring-2 ring-white"
                      style={{ backgroundColor: bronze }}
                    />
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[9.5px] font-extrabold uppercase tracking-[0.03em]" style={{ color: bronze }}>
                        {item.role}
                      </p>
                      {item.period && (
                        <span className="text-[7.8px] italic text-[#3A2D28] whitespace-nowrap shrink-0">
                          {item.period}
                        </span>
                      )}
                    </div>
                    {item.company && (
                      <p className="text-[8.6px] font-medium text-[#4A3C36] mt-0.5">{item.company}</p>
                    )}
                    {bullets.length > 0 && (
                      <ul className="mt-1 space-y-0.5 pl-3 list-disc marker:text-[#2C1913]">
                        {bullets.map((b, bi) => (
                          <li key={bi} className="text-[8.2px] leading-[1.38] text-[#2B2421]">
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    };

    const renderEspressoMain = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const paras = sliceItemsForPage(summaryParagraphs, slice);
          if (!paras.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderMainHeading(withContinuationTitle('À propos', slice.isContinuation))}
              <div className="space-y-1.5">
                {paras.map((p, idx) => (
                  <p key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.5px] leading-[1.48] text-[#2B2421]">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          );
        }
        case 'experiences':
          return renderTimelineList(key, 'Expérience professionnelle', doc.experiences, slice);
        case 'internships':
          return renderTimelineList(key, 'Stages', doc.internships, slice);
        case 'volunteering':
          return renderTimelineList(key, 'Engagement associatif', doc.volunteering, slice);
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice);
          if (!items.length) return null;
          return renderTimelineList(
            key,
            'Projets',
            items.map((p) => ({
              id: p.id,
              role: p.title,
              company: p.role || '',
              period: p.period || '',
              description: p.description,
            })),
            { ...slice, startIndex: 0, endIndex: items.length }
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderMainHeading(withContinuationTitle('Réalisations', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#2C1913]">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.3px] leading-[1.38] text-[#2B2421]">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderMainHeading(withContinuationTitle('Publications', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#2C1913]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.3px] leading-[1.38] text-[#2B2421]">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        data-next-aside-top="24"
        data-next-main-top="24"
        data-bottom-safe="18"
        className="relative flex flex-col w-full h-full bg-white text-[#1F1512]"
        style={{ fontFamily }}
      >
        {isFirstPage && (
          <div className="relative shrink-0" style={{ height: compact ? '132px' : '148px' }}>
            <div
              className="w-full h-full flex items-center pl-8 pr-48"
              style={{ backgroundColor: espresso }}
            >
              <div className="min-w-0">
                <h1 className="text-[28px] font-extrabold uppercase text-white leading-[1.02] tracking-[0.02em]">
                  <span className="block">{nameSplit.first}</span>
                  {nameSplit.rest && <span className="block">{nameSplit.rest}</span>}
                </h1>
                {doc.personal.title && (
                  <p
                    className="text-[9.5px] uppercase tracking-[0.22em] font-medium mt-2"
                    style={{ color: bronze }}
                  >
                    {doc.personal.title}
                  </p>
                )}
              </div>
            </div>
            <div
              className="absolute right-8 top-0 w-[138px] overflow-hidden rounded-b-[18px] shadow-md bg-[#E6DDD4]"
              style={{ height: compact ? '156px' : '174px' }}
            >
              {renderAvatarImage('w-full h-full', espresso, bronze, { fontSize: '36px' })}
            </div>
          </div>
        )}

        <div className={`flex flex-1 min-h-0 ${isFirstPage ? '' : 'pt-4'}`}>
          {/* Colonne gauche */}
          <div className="w-[38%] shrink-0 flex flex-col min-h-0">
            {isFirstPage && contactItems.length > 0 && (
              <div className="px-6 pt-5 pb-4 space-y-2">
                {contactItems.map(({ key, val, Icon }) => (
                  <div key={key} className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                      style={{ color: bronze }}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={2.2} />
                    </span>
                    <span className="text-[8.2px] text-[#3F332E] leading-tight break-all">{val}</span>
                  </div>
                ))}
              </div>
            )}

            <div
              className={`flex-1 px-6 pt-5 pb-5 space-y-3.5 rounded-tr-[28px] ${
                isFirstPage ? '' : 'mt-0'
              }`}
              style={{ backgroundColor: espresso }}
            >
              {asideSlices.map(renderEspressoAside)}
            </div>
          </div>

          {/* Colonne droite */}
          <div
            className={`flex-1 min-w-0 px-6 pb-5 ${
              isFirstPage ? (compact ? 'pt-8' : 'pt-10') : 'pt-2'
            } ${tight ? 'space-y-3' : 'space-y-4'}`}
          >
            {mainSlices.map(renderEspressoMain)}
          </div>
        </div>

        {totalPages > 1 && (
          <div
            data-cv-repeat-bottom="true"
            className="shrink-0 px-6 py-1.5 flex items-center justify-end text-[7.5px] font-mono text-[#7C6D66]"
          >
            Page {pageNum} / {totalPages}
          </div>
        )}
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 22 : ONDE TERRACOTTA (Sable #E2D2C5, Terracotta #7B341E, Vagues)
     ============================================================================ */
  if (template.layout === 'terracotta-wave') {
    const sand = '#E2D2C5';
    const terra = accent || '#7B341E';
    const asideOrder = filterOrderedKeys(activeSections, [
      'languages',
      'skills',
      'certifications',
      'interests',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'education',
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderSectionTitle = (label: string) => (
      <h3
        data-cv-sec-head="true"
        className="text-[11px] font-extrabold uppercase tracking-[0.06em] mb-2"
        style={{ color: terra }}
      >
        {label}
      </h3>
    );

    const renderWaveAside = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSectionTitle(withContinuationTitle('Langues', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((lang, idx) => {
                  const pct = parseLanguagePercent(lang.level, slice.startIndex + idx);
                  return (
                    <div key={lang.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-center justify-between gap-2">
                      <span className="text-[8.5px] font-medium text-[#2F241F] truncate max-w-[66px]">
                        {lang.name}
                      </span>
                      <div className="w-[46px] h-[5px] rounded-full bg-white overflow-hidden shrink-0">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: terra }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSectionTitle(withContinuationTitle('Compétences', slice.isContinuation))}
              <ul className="space-y-1">
                {items.map((sk, idx) => (
                  <li key={sk.id || idx} data-cv-item={slice.startIndex + idx} className="text-[8.5px] text-[#2F241F] leading-snug">
                    {sk.name}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSectionTitle(withContinuationTitle('Certifications', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((c, idx) => (
                  <div key={c.id || idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.3px] font-semibold text-[#2F241F] leading-tight">{c.title}</p>
                    <p className="text-[7.5px] italic text-[#5C4940]">
                      {[c.issuer, c.year].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSectionTitle(withContinuationTitle('Centres d’intérêt', slice.isContinuation))}
              <ul className="space-y-1">
                {items.map((it, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.5px] text-[#2F241F] leading-snug">
                    {it}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSectionTitle(withContinuationTitle('Références', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.3px] font-semibold text-[#2F241F]">{r.name}</p>
                    {r.detail && <p className="text-[7.5px] text-[#5C4940]">{r.detail}</p>}
                    {r.meta && <p className="text-[7px] text-[#6E5B52]">{r.meta}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        default:
          return null;
      }
    };

    const renderWaveEntries = (
      key: CVSectionKey,
      title: string,
      entries: { id?: string; role: string; company: string; period: string; description: string }[],
      slice: ColumnSectionSlice
    ) => {
      const items = sliceItemsForPage(entries, slice);
      if (!items.length) return null;
      return (
        <div key={key} data-cv-sec={key} data-cv-col="main">
          {renderSectionTitle(withContinuationTitle(title, slice.isContinuation))}
          <div className={tight ? 'space-y-2.5' : 'space-y-3'}>
            {items.map((item, idx) => {
              const bullets = splitDescriptionBullets(item.description);
              return (
                <div key={item.id || idx} data-cv-item={slice.startIndex + idx}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[9.5px] font-bold text-[#1E1A18] leading-tight">{item.role}</p>
                      {item.company && (
                        <p className="text-[8.4px] italic text-[#4E423C] mt-0.5">{item.company}</p>
                      )}
                    </div>
                    {item.period && (
                      <span className="text-[8px] italic text-[#3E322D] text-right leading-tight whitespace-nowrap shrink-0">
                        {item.period}
                      </span>
                    )}
                  </div>
                  {bullets.length > 0 && (
                    <ul className="mt-1 space-y-0.5 pl-3.5 list-disc marker:text-[#7B341E]">
                      {bullets.map((b, bi) => (
                        <li key={bi} className="text-[8.2px] leading-[1.38] text-[#2A2422]">
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    };

    const renderWaveMain = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const paras = sliceItemsForPage(summaryParagraphs, slice);
          if (!paras.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSectionTitle(withContinuationTitle('Profil', slice.isContinuation))}
              <div className="space-y-1">
                {paras.map((p, idx) => (
                  <p key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.4px] leading-[1.45] text-[#2A2422]">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          );
        }
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSectionTitle(withContinuationTitle('Formation', slice.isContinuation))}
              <div className="space-y-2">
                {items.map((edu, idx) => (
                  <div key={edu.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[9.2px] font-semibold text-[#1E1A18] leading-tight">{edu.degree}</p>
                      <p className="text-[8.4px] text-[#4E423C] leading-snug">{edu.school}</p>
                      {edu.details && <p className="text-[7.6px] italic text-[#6A5A52]">{edu.details}</p>}
                    </div>
                    {edu.year && (
                      <span className="text-[8px] italic text-[#3E322D] whitespace-nowrap shrink-0">{edu.year}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'experiences':
          return renderWaveEntries(key, 'Expérience professionnelle', doc.experiences, slice);
        case 'internships':
          return renderWaveEntries(key, 'Stages', doc.internships, slice);
        case 'volunteering':
          return renderWaveEntries(key, 'Engagement associatif', doc.volunteering, slice);
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice);
          if (!items.length) return null;
          return renderWaveEntries(
            key,
            'Projets',
            items.map((p) => ({
              id: p.id,
              role: p.title,
              company: p.role || '',
              period: p.period || '',
              description: p.description,
            })),
            { ...slice, startIndex: 0, endIndex: items.length }
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSectionTitle(withContinuationTitle('Réalisations', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#7B341E]">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.2px] leading-[1.38] text-[#2A2422]">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSectionTitle(withContinuationTitle('Publications', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#7B341E]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.2px] leading-[1.38] text-[#2A2422]">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        data-next-aside-top="24"
        data-next-main-top="24"
        data-bottom-safe="18"
        className="relative flex flex-col w-full h-full bg-white text-[#231D1A] overflow-hidden"
        style={{ fontFamily }}
      >
        {isFirstPage && (
          <div className="relative shrink-0" style={{ height: compact ? '138px' : '156px' }}>
            <svg
              viewBox="0 0 495 156"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M0,0 L495,0 L495,124 C448,148 408,118 356,128 C302,138 282,158 232,146 C188,136 164,118 118,134 C68,152 28,142 0,126 Z"
                fill={sand}
              />
            </svg>
            <div className="relative z-10 flex items-center gap-6 px-8 h-full pb-4">
              <div className="w-[98px] h-[98px] rounded-full overflow-hidden shrink-0 shadow-sm bg-[#D6C3B3]">
                {renderAvatarImage('w-full h-full', terra, '#FFFFFF', { fontSize: '28px' })}
              </div>
              <div className="min-w-0 flex-1">
                <h1
                  className="text-[24px] font-extrabold uppercase tracking-[0.04em] leading-tight"
                  style={{ color: terra }}
                >
                  {doc.personal.fullName || 'Nom Prénom'}
                </h1>
                {doc.personal.title && (
                  <p
                    className="text-[11px] font-extrabold uppercase tracking-[0.08em] mt-1"
                    style={{ color: terra }}
                  >
                    {doc.personal.title}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="relative flex flex-1 min-h-0">
          {/* Colonne gauche sable organique */}
          <div className="relative w-[38%] shrink-0">
            <svg
              viewBox="0 0 188 544"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path
                d={
                  isFirstPage
                    ? 'M0,38 C16,2 68,-6 112,24 C156,52 178,76 176,128 C174,174 188,214 176,262 C164,312 184,368 168,426 C158,468 172,516 158,544 L0,544 Z'
                    : 'M0,0 L166,0 C178,96 156,192 172,292 C184,378 162,464 166,544 L0,544 Z'
                }
                fill={sand}
              />
            </svg>
            <div className={`relative z-10 pl-7 pr-9 ${isFirstPage ? 'pt-11' : 'pt-5'} pb-5 space-y-4`}>
              {isFirstPage && contactItems.length > 0 && (
                <div>
                  {renderSectionTitle('Coordonnées')}
                  <div className="space-y-2">
                    {contactItems.map(({ key, val, Icon }) => {
                      const DisplayIcon = key === 'loc' ? Home : Icon;
                      return (
                        <div key={key} className="flex items-start gap-2 min-w-0">
                          <DisplayIcon
                            className="w-3.5 h-3.5 mt-0.5 shrink-0"
                            style={{ color: terra }}
                            strokeWidth={2.2}
                          />
                          <span className="text-[8.2px] text-[#2F241F] leading-snug break-all">{val}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {asideSlices.map(renderWaveAside)}
            </div>
          </div>

          {/* Colonne droite blanche */}
          <div className={`flex-1 min-w-0 pl-4 pr-7 ${isFirstPage ? 'pt-2' : 'pt-5'} pb-5 ${tight ? 'space-y-3' : 'space-y-4'}`}>
            {mainSlices.map(renderWaveMain)}
          </div>
        </div>

        {totalPages > 1 && (
          <div
            data-cv-repeat-bottom="true"
            className="shrink-0 px-7 py-1.5 flex items-center justify-end text-[7.5px] font-mono text-[#7E6B61]"
          >
            Page {pageNum} / {totalPages}
          </div>
        )}
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 23 : STUDIO SOLAIRE (Jaune #FFD21E, Gris #F4F5F6, Arche portrait)
     ============================================================================ */
  if (template.layout === 'solar-studio') {
    const solar = accent || '#FFD21E';
    const solarInk = getContrastInk(solar, '#1E2022');
    const sidebarBg = '#F4F5F6';

    const asideOrder = filterOrderedKeys(activeSections, [
      'education',
      'languages',
      'certifications',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'profile',
      'experiences',
      'internships',
      'projects',
      'skills',
      'volunteering',
      'achievements',
      'publications',
      'interests',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderDotMeter = (pct: number) => {
      const filled = Math.max(1, Math.min(6, Math.round((pct / 100) * 6)));
      return (
        <div className="flex items-center gap-[3px] shrink-0">
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className="w-[4.5px] h-[7px] rounded-full"
              style={{ backgroundColor: i < filled ? solar : '#D6D9DC' }}
            />
          ))}
        </div>
      );
    };

    const renderHeading = (label: string) => (
      <h3
        data-cv-sec-head="true"
        className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#1E2022] mb-2"
      >
        {label}
      </h3>
    );

    const renderSolarAside = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderHeading(withContinuationTitle('Formation', slice.isContinuation))}
              <div className="space-y-2.5">
                {items.map((edu, idx) => (
                  <div key={edu.id || idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.8px] font-bold text-[#1E2022] leading-tight">{edu.degree}</p>
                    <p className="text-[8px] text-[#45494F] leading-snug">{edu.school}</p>
                    {edu.year && <p className="text-[7.5px] text-[#696F77]">{edu.year}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderHeading(withContinuationTitle('Langues', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((l, idx) => (
                  <div key={l.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-center justify-between gap-2">
                    <span className="text-[8.4px] font-medium text-[#1E2022] truncate">{l.name}</span>
                    <span className="text-[7.4px] text-[#636870] shrink-0">{l.level}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderHeading(withContinuationTitle('Certifications', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((c, idx) => (
                  <div key={c.id || idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.3px] font-semibold text-[#1E2022] leading-tight">{c.title}</p>
                    <p className="text-[7.5px] text-[#5C6168]">
                      {[c.issuer, c.year].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderHeading(withContinuationTitle('Références', slice.isContinuation))}
              <div className="space-y-2.5">
                {items.map((r, idx) => (
                  <div
                    key={idx}
                    data-cv-item={slice.startIndex + idx}
                    className="pl-2.5 border-l-[3px]"
                    style={{ borderColor: solar }}
                  >
                    <p className="text-[8.6px] font-bold text-[#1E2022] leading-tight">{r.name}</p>
                    {r.detail && <p className="text-[7.8px] text-[#45494F] leading-snug">{r.detail}</p>}
                    {r.meta && <p className="text-[7.4px] text-[#666C73] leading-snug">{r.meta}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        default:
          return null;
      }
    };

    const renderSolarEntries = (
      key: CVSectionKey,
      title: string,
      entries: { id?: string; role: string; company: string; period: string; description: string }[],
      slice: ColumnSectionSlice
    ) => {
      const items = sliceItemsForPage(entries, slice);
      if (!items.length) return null;
      return (
        <div key={key} data-cv-sec={key} data-cv-col="main">
          {renderHeading(withContinuationTitle(title, slice.isContinuation))}
          <div className={tight ? 'space-y-2.5' : 'space-y-3.5'}>
            {items.map((item, idx) => (
              <div key={item.id || idx} data-cv-item={slice.startIndex + idx}>
                {item.period && (
                  <p className="text-[8px] font-medium text-[#52565C]">{item.period}</p>
                )}
                <p className="text-[9.2px] font-extrabold text-[#1E2022] leading-snug">{item.role}</p>
                {item.company && (
                  <p className="text-[8.3px] font-medium text-[#373B40]">{item.company}</p>
                )}
                {item.description?.trim() && (
                  <p
                    className="mt-1.5 pl-3 border-l-[3px] text-[8.2px] leading-[1.42] text-[#2B2F34]"
                    style={{ borderColor: solar }}
                  >
                    {item.description.replace(/\n+/g, ' ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    };

    const renderSolarMain = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const paras = sliceItemsForPage(summaryParagraphs, slice);
          if (!paras.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderHeading(withContinuationTitle('Profil', slice.isContinuation))}
              <div className="space-y-1">
                {paras.map((p, idx) => (
                  <p key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.3px] leading-[1.44] text-[#2B2F34]">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          );
        }
        case 'experiences':
          return renderSolarEntries(key, 'Expérience professionnelle', doc.experiences, slice);
        case 'internships':
          return renderSolarEntries(key, 'Stages', doc.internships, slice);
        case 'volunteering':
          return renderSolarEntries(key, 'Bénévolat', doc.volunteering, slice);
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice);
          if (!items.length) return null;
          return renderSolarEntries(
            key,
            'Projets',
            items.map((p) => ({
              id: p.id,
              role: p.title,
              company: p.role || '',
              period: p.period || '',
              description: p.description,
            })),
            { ...slice, startIndex: 0, endIndex: items.length }
          );
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderHeading(withContinuationTitle('Compétences_', slice.isContinuation))}
              <div className="grid grid-cols-2 gap-x-5 gap-y-2">
                {items.map((sk, idx) => (
                  <div
                    key={sk.id || idx}
                    data-cv-item={slice.startIndex + idx}
                    className="flex items-center justify-between gap-2 min-w-0"
                  >
                    <span className="text-[8.4px] font-medium text-[#1E2022] truncate">{sk.name}</span>
                    {renderDotMeter(parseSkillPercent(sk.level, slice.startIndex + idx))}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderHeading(withContinuationTitle('Centres d’intérêt', slice.isContinuation))}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {items.map((it, idx) => (
                  <div key={idx} data-cv-item={slice.startIndex + idx} className="flex items-center gap-1.5">
                    <span className="w-[3px] h-[9px] rounded-full shrink-0" style={{ backgroundColor: solar }} />
                    <span className="text-[8.4px] font-medium text-[#1E2022]">{it}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderHeading(withContinuationTitle('Réalisations', slice.isContinuation))}
              <ul className="space-y-1 pl-3 border-l-[3px]" style={{ borderColor: solar }}>
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.2px] leading-[1.38] text-[#2B2F34]">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderHeading(withContinuationTitle('Publications', slice.isContinuation))}
              <ul className="space-y-1 pl-3 border-l-[3px]" style={{ borderColor: solar }}>
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.2px] leading-[1.38] text-[#2B2F34]">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        default:
          return null;
      }
    };

    const locItem = contactItems.find((c) => c.key === 'loc');
    const groupedItems = contactItems.filter((c) => c.key !== 'loc');

    return (
      <div
        data-next-aside-top="24"
        data-next-main-top="24"
        data-bottom-safe="18"
        className="relative flex w-full h-full bg-white text-[#1E2022]"
        style={{
          fontFamily,
          background: `linear-gradient(to right, ${sidebarBg} 38%, #FFFFFF 38%)`,
        }}
      >
        {/* Colonne gauche grise */}
        <div className="w-[38%] shrink-0 flex flex-col min-h-0">
          {isFirstPage && (
            <div className="relative bg-white flex flex-col items-center pt-0 pb-3 overflow-hidden">
              <div
                className="w-full h-4 absolute bottom-0 left-0 right-0"
                style={{ backgroundColor: sidebarBg }}
              />
              <div
                className="relative z-10 w-[128px] rounded-b-full overflow-hidden ring-[10px] ring-white shadow-sm"
                style={{ height: compact ? '144px' : '162px', backgroundColor: solar }}
              >
                {renderAvatarImage('w-full h-full', solar, solarInk, { fontSize: '30px' })}
              </div>
            </div>
          )}

          <div
            className={`flex-1 px-6 pb-5 space-y-4 ${isFirstPage ? 'pt-5' : 'pt-6'}`}
            style={{ backgroundColor: sidebarBg }}
          >
            {isFirstPage && contactItems.length > 0 && (
              <div>
                {renderHeading('Contact')}
                <div className="space-y-2.5">
                  {locItem && (
                    <div className="flex items-start gap-2.5">
                      <span
                        className="w-[18px] h-[24px] rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: solar, color: solarInk }}
                      >
                        <MapPin className="w-3 h-3" strokeWidth={2.4} />
                      </span>
                      <span className="text-[8px] text-[#35393F] leading-snug pt-0.5">{locItem.val}</span>
                    </div>
                  )}
                  {groupedItems.length > 0 && (
                    <div className="flex items-stretch gap-2.5">
                      <div
                        className="w-[18px] rounded-full flex flex-col items-center justify-around py-1.5 shrink-0"
                        style={{ backgroundColor: solar, color: solarInk }}
                      >
                        {groupedItems.map(({ key, Icon }) => (
                          <Icon key={key} className="w-2.5 h-2.5" strokeWidth={2.4} />
                        ))}
                      </div>
                      <div className="flex flex-col justify-around py-0.5 space-y-1.5 min-w-0">
                        {groupedItems.map(({ key, val }) => (
                          <span key={key} className="text-[8px] font-semibold text-[#1E2022] break-all leading-tight">
                            {val}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            {asideSlices.map(renderSolarAside)}
          </div>
        </div>

        {/* Colonne droite blanche */}
        <div className="flex-1 min-w-0 flex flex-col px-7 pb-5">
          {isFirstPage && (
            <div className={compact ? 'pt-7 pb-4' : 'pt-10 pb-5'}>
              <h1 className="text-[27px] font-extrabold uppercase tracking-[0.04em] leading-[1.05] text-[#22252A]">
                <span className="block">{nameSplit.first}</span>
                {nameSplit.rest && <span className="block">{nameSplit.rest}</span>}
              </h1>
              {doc.personal.title && (
                <p className="text-[10.5px] uppercase tracking-[0.18em] text-[#3D4249] mt-1.5 font-medium">
                  {doc.personal.title}
                </p>
              )}
              <div className="w-full h-[2px] mt-4" style={{ backgroundColor: solar, opacity: 0.85 }} />
            </div>
          )}

          <div className={`flex-1 ${isFirstPage ? '' : 'pt-6'} ${tight ? 'space-y-3' : 'space-y-4'}`}>
            {mainSlices.map(renderSolarMain)}
          </div>

          {totalPages > 1 && (
            <div
              data-cv-repeat-bottom="true"
              className="shrink-0 pt-2 flex items-center justify-end text-[7.5px] font-mono text-[#7C828B]"
            >
              Page {pageNum} / {totalPages}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 24 : FORÊT BICOLORE (Crème #F0EFEA / Vert Forêt #081B12 / Sauge #B7BF99)
     ============================================================================ */
  if (template.layout === 'forest-split') {
    const cream = '#F0EFEA';
    const forest = '#081B12';
    const sage = accent || '#B7BF99';
    const sageInk = getContrastInk(sage, forest);

    const asideOrder = filterOrderedKeys(activeSections, [
      'skills',
      'education',
      'languages',
      'certifications',
      'interests',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderCapsule = (label: string) => (
      <div data-cv-sec-head="true" className="mb-2">
        <span
          className="inline-block rounded-full px-3.5 py-0.5 text-[9.5px] font-bold shadow-xs"
          style={{ backgroundColor: sage, color: sageInk }}
        >
          {label}
        </span>
      </div>
    );

    const renderForestAside = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderCapsule(withContinuationTitle('Compétences', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((sk, idx) => (
                  <div
                    key={sk.id || idx}
                    data-cv-item={slice.startIndex + idx}
                    className="flex items-center justify-between gap-2 text-[8.5px] text-[#172820]"
                  >
                    <span className="truncate font-medium">{sk.name}</span>
                    <span className="font-mono text-[8px] tabular-nums font-semibold shrink-0">
                      {parseSkillPercent(sk.level, slice.startIndex + idx)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderCapsule(withContinuationTitle('Formation', slice.isContinuation))}
              <div className="space-y-2">
                {items.map((edu, idx) => (
                  <div key={edu.id || idx} data-cv-item={slice.startIndex + idx} className="text-[#172820]">
                    <p className="text-[8.6px] font-bold leading-snug">{edu.degree}</p>
                    <p className="text-[8px] text-[#35463E] leading-snug">{edu.school}</p>
                    {edu.year && <p className="text-[7.5px] text-[#4C5E55] mt-0.5">{edu.year}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderCapsule(withContinuationTitle('Langues', slice.isContinuation))}
              <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                {items.slice(0, 6).map((lang, idx) => (
                  <div key={lang.id || idx} data-cv-item={slice.startIndex + idx}>
                    <CircularRing
                      percent={parseLanguagePercent(lang.level, slice.startIndex + idx)}
                      label={lang.name}
                      strokeColor={forest}
                      trackColor="#C7CCB8"
                      textColor={forest}
                      labelColor="#172820"
                      labelTop={true}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderCapsule(withContinuationTitle('Certifications', slice.isContinuation))}
              <div className="space-y-1.5 text-[#172820]">
                {items.map((c, idx) => (
                  <div key={c.id || idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.2px] font-bold leading-tight">{c.title}</p>
                    <p className="text-[7.4px] text-[#41534A]">
                      {[c.issuer, c.year].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderCapsule(withContinuationTitle('Intérêts', slice.isContinuation))}
              <div className="flex flex-wrap gap-1.5">
                {items.map((it, idx) => (
                  <span
                    key={idx}
                    data-cv-item={slice.startIndex + idx}
                    className="text-[8px] font-medium text-[#172820] bg-black/5 rounded-full px-2 py-0.5"
                  >
                    {it}
                  </span>
                ))}
              </div>
            </div>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderCapsule(withContinuationTitle('Références', slice.isContinuation))}
              <div className="space-y-1.5 text-[#172820]">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.2px] font-bold">{r.name}</p>
                    {r.detail && <p className="text-[7.4px] text-[#35463E]">{r.detail}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        default:
          return null;
      }
    };

    const renderForestEntries = (
      key: CVSectionKey,
      title: string,
      entries: { id?: string; role: string; company: string; period: string; description: string }[],
      slice: ColumnSectionSlice
    ) => {
      const items = sliceItemsForPage(entries, slice);
      if (!items.length) return null;
      return (
        <div key={key} data-cv-sec={key} data-cv-col="main">
          {renderCapsule(withContinuationTitle(title, slice.isContinuation))}
          <div className={tight ? 'space-y-2.5' : 'space-y-3.5'}>
            {items.map((item, idx) => {
              const bullets = splitDescriptionBullets(item.description);
              return (
                <div key={item.id || idx} data-cv-item={slice.startIndex + idx} className="text-white">
                  <p className="text-[9.5px] font-bold leading-tight">{item.role}</p>
                  <p className="text-[8px] mt-0.5 leading-snug" style={{ color: sage }}>
                    {[item.period, item.company].filter(Boolean).join(' | ')}
                  </p>
                  {bullets.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5 pl-3.5 list-disc marker:text-white/75">
                      {bullets.map((b, bi) => (
                        <li key={bi} className="text-[8.1px] leading-[1.38] text-white/90">
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    };

    const renderForestMain = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'experiences':
          return renderForestEntries(key, 'Expériences', doc.experiences, slice);
        case 'internships':
          return renderForestEntries(key, 'Stages', doc.internships, slice);
        case 'volunteering':
          return renderForestEntries(key, 'Bénévolat', doc.volunteering, slice);
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice);
          if (!items.length) return null;
          return renderForestEntries(
            key,
            'Projets',
            items.map((p) => ({
              id: p.id,
              role: p.title,
              company: p.role || '',
              period: p.period || '',
              description: p.description,
            })),
            { ...slice, startIndex: 0, endIndex: items.length }
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderCapsule(withContinuationTitle('Réalisations', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-white/75">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.1px] leading-[1.38] text-white/90">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderCapsule(withContinuationTitle('Publications', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-white/75">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.1px] leading-[1.38] text-white/90">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        data-next-aside-top="24"
        data-next-main-top="24"
        data-bottom-safe="18"
        className="relative flex flex-col w-full h-full"
        style={{
          fontFamily,
          background: `linear-gradient(to right, ${cream} 46.5%, ${forest} 46.5%)`,
        }}
      >
        {isFirstPage && (
          <div className="relative shrink-0 px-7 pt-7">
            <div className="flex items-start justify-between gap-4">
              <div className="w-[46.5%] pr-3 pt-1">
                <h1 className="text-[28px] font-extrabold uppercase tracking-[0.02em] leading-[0.98] text-[#172820]">
                  {firstName}
                </h1>
                {lastName && (
                  <p className="text-[22px] font-light tracking-[0.01em] leading-tight text-[#172820] mt-0.5">
                    {lastName}
                  </p>
                )}
                {doc.personal.title && (
                  <p className="text-[9.5px] font-medium tracking-[0.14em] uppercase text-[#172820] mt-2">
                    {doc.personal.title}
                  </p>
                )}
              </div>
              <div className="relative z-20 -mb-7 mr-2 shrink-0">
                <div
                  className="w-[126px] h-[126px] rounded-full overflow-hidden border-[5px] shadow-md"
                  style={{ borderColor: cream, backgroundColor: '#D8DDD1' }}
                >
                  {renderAvatarImage('w-full h-full', sage, forest, { fontSize: '30px' })}
                </div>
              </div>
            </div>

            {doc.personal.summary?.trim() && (
              <div
                className="relative z-10 rounded-[20px] px-5 py-3.5 mt-1 shadow-sm"
                style={{ backgroundColor: sage }}
              >
                <span
                  className="inline-block rounded-full px-3.5 py-0.5 text-[8.5px] font-bold text-white mb-1.5"
                  style={{ backgroundColor: forest }}
                >
                  À propos
                </span>
                <p className="text-[8.1px] leading-[1.42] font-medium" style={{ color: sageInk }}>
                  {doc.personal.summary.trim()}
                </p>
              </div>
            )}
          </div>
        )}

        <div className={`flex flex-1 min-h-0 ${isFirstPage ? 'pt-4' : 'pt-6'}`}>
          <div className={`w-[46.5%] shrink-0 px-7 pb-5 ${tight ? 'space-y-3' : 'space-y-3.5'}`}>
            {asideSlices.map(renderForestAside)}
            {isFirstPage && contactItems.length > 0 && (
              <div data-cv-p1-bottom="aside" className="pt-2 space-y-1.5">
                {contactItems.map(({ key, val, Icon }) => (
                  <div key={key} className="flex items-center gap-2 min-w-0">
                    <span className="w-4 h-4 rounded-full bg-[#6B3B45] text-white flex items-center justify-center shrink-0">
                      <Icon className="w-2.5 h-2.5" strokeWidth={2.2} />
                    </span>
                    <span className="text-[8px] text-[#1D2B24] break-all leading-tight">{val}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`flex-1 min-w-0 px-6 pb-5 ${tight ? 'space-y-3' : 'space-y-4'}`}>
            {mainSlices.map(renderForestMain)}
          </div>
        </div>

        {totalPages > 1 && (
          <div
            data-cv-repeat-bottom="true"
            className="shrink-0 px-6 py-1.5 flex items-center justify-end text-[7.5px] font-mono text-white/65"
          >
            Page {pageNum} / {totalPages}
          </div>
        )}
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 25 : ARCHITECTE JAUNE (Jaune #FFE04B, Noir #141414, Courbes topo)
     ============================================================================ */
  if (template.layout === 'architect-yellow') {
    const yellow = accent || '#FFE04B';
    const yellowInk = getContrastInk(yellow, '#141414');

    const asideOrder = filterOrderedKeys(activeSections, [
      'skills',
      'certifications',
      'languages',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'experiences',
      'internships',
      'projects',
      'education',
      'volunteering',
      'achievements',
      'publications',
      'interests',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderSplitHeading = (label: string, fullWidthBlock = false) => (
      <div data-cv-sec-head="true" className="relative flex items-center mb-2.5">
        <div
          className={`px-2.5 py-1 text-[9.5px] font-extrabold uppercase tracking-[0.05em] ${
            fullWidthBlock ? 'w-full' : 'shrink-0'
          }`}
          style={{ backgroundColor: yellow, color: yellowInk }}
        >
          {label}
        </div>
        {!fullWidthBlock && <div className="h-[2.5px] flex-1 bg-[#141414]" />}
      </div>
    );

    const renderTopo = () => (
      <>
        <svg
          viewBox="0 0 180 120"
          className="absolute top-0 left-0 w-[160px] h-[106px] pointer-events-none opacity-65"
          fill="none"
          aria-hidden="true"
        >
          <path d="M-10,20 C40,10 60,55 110,45 C140,40 155,15 170,-5" stroke={yellow} strokeWidth="1.2" />
          <path d="M-10,42 C36,28 64,74 122,58 C154,50 165,25 180,5" stroke={yellow} strokeWidth="1.1" />
          <path d="M-10,66 C44,50 70,94 134,72 C164,62 175,38 190,18" stroke={yellow} strokeWidth="1" />
          <path d="M-10,92 C48,74 78,112 146,88" stroke={yellow} strokeWidth="0.9" />
        </svg>
        <svg
          viewBox="0 0 220 90"
          className="absolute bottom-0 right-0 w-[195px] h-[78px] pointer-events-none opacity-65"
          fill="none"
          aria-hidden="true"
        >
          <path d="M10,95 C40,45 95,65 135,28 C165,2 195,18 228,4" stroke={yellow} strokeWidth="1.2" />
          <path d="M38,95 C68,54 115,74 152,38 C178,14 202,28 232,16" stroke={yellow} strokeWidth="1.1" />
          <path d="M68,95 C96,64 138,82 170,50 C192,28 212,40 236,30" stroke={yellow} strokeWidth="1" />
        </svg>
      </>
    );

    const renderArchAside = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSplitHeading(withContinuationTitle('Compétences', slice.isContinuation), true)}
              <div className="divide-y divide-[#E5E7EB]">
                {items.map((sk, idx) => (
                  <p key={sk.id || idx} data-cv-item={slice.startIndex + idx} className="py-1.5 text-[8.4px] font-medium text-[#1F1F1F] leading-snug">
                    {sk.name}
                  </p>
                ))}
              </div>
            </div>
          );
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside" className="bg-[#F2F3F4] p-2.5">
              {renderSplitHeading(withContinuationTitle('Certifications', slice.isContinuation), true)}
              <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                {items.map((c, idx) => (
                  <div key={c.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-start gap-1">
                    <CheckSquare className="w-2.5 h-2.5 mt-0.5 shrink-0 text-[#141414]" strokeWidth={2.2} />
                    <span className="text-[7.7px] text-[#1F1F1F] leading-tight">{c.title}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside" className="bg-[#F2F3F4] p-2.5">
              {renderSplitHeading(withContinuationTitle('Langues', slice.isContinuation), true)}
              <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                {items.map((l, idx) => (
                  <div key={l.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-start gap-1">
                    <CheckSquare className="w-2.5 h-2.5 mt-0.5 shrink-0 text-[#141414]" strokeWidth={2.2} />
                    <div className="min-w-0">
                      <p className="text-[7.9px] font-semibold text-[#141414] leading-tight">{l.name}</p>
                      <p className="text-[7px] text-[#525252] leading-tight">{l.level}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside" className="bg-[#F2F3F4] p-2.5">
              {renderSplitHeading(withContinuationTitle('Références', slice.isContinuation), true)}
              <div className="space-y-1.5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8px] font-bold text-[#141414] leading-tight">{r.name}</p>
                    {r.detail && <p className="text-[7.3px] text-[#454545]">{r.detail}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        default:
          return null;
      }
    };

    const renderArchEntries = (
      key: CVSectionKey,
      title: string,
      entries: { id?: string; role: string; company: string; period: string; description: string }[],
      slice: ColumnSectionSlice
    ) => {
      const items = sliceItemsForPage(entries, slice);
      if (!items.length) return null;
      return (
        <div key={key} data-cv-sec={key} data-cv-col="main">
          {renderSplitHeading(withContinuationTitle(title, slice.isContinuation))}
          <div className="space-y-3 divide-y divide-[#ECEEEF]">
            {items.map((item, idx) => {
              const bullets = splitDescriptionBullets(item.description);
              return (
                <div key={item.id || idx} data-cv-item={slice.startIndex + idx} className={idx > 0 ? 'pt-2.5' : ''}>
                  <p className="text-[9.2px] font-bold text-[#141414] leading-snug">
                    {item.role}
                    {item.company ? `, ${item.company}` : ''}
                  </p>
                  {item.period && <p className="text-[7.8px] text-[#52565C] mb-1.5">{item.period}</p>}
                  {bullets.length > 0 && (
                    <div className="space-y-1.5">
                      {bullets.map((b, bi) => (
                        <p
                          key={bi}
                          className="pl-2.5 border-l-[3.5px] border-[#E4E6E8] text-[8px] leading-[1.38] text-[#262626]"
                        >
                          {b}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    };

    const renderArchMain = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'experiences':
          return renderArchEntries(key, 'Expériences', doc.experiences, slice);
        case 'internships':
          return renderArchEntries(key, 'Stages', doc.internships, slice);
        case 'volunteering':
          return renderArchEntries(key, 'Engagement', doc.volunteering, slice);
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice);
          if (!items.length) return null;
          return renderArchEntries(
            key,
            'Projets',
            items.map((p) => ({
              id: p.id,
              role: p.title,
              company: p.role || '',
              period: p.period || '',
              description: p.description,
            })),
            { ...slice, startIndex: 0, endIndex: items.length }
          );
        }
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSplitHeading(withContinuationTitle('Formations', slice.isContinuation))}
              <div className="space-y-2 divide-y divide-[#ECEEEF]">
                {items.map((edu, idx) => (
                  <div key={edu.id || idx} data-cv-item={slice.startIndex + idx} className={idx > 0 ? 'pt-2' : ''}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[9px] font-bold text-[#141414] leading-tight">{edu.school}</p>
                        <p className="text-[8.1px] text-[#3F3F3F] mt-0.5">{edu.degree}</p>
                      </div>
                      {edu.year && (
                        <span className="text-[8px] font-bold text-[#141414] whitespace-nowrap shrink-0">
                          {edu.year}
                        </span>
                      )}
                    </div>
                    {edu.details && <p className="text-[7.5px] text-[#5C5C5C] mt-0.5">{edu.details}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSplitHeading(withContinuationTitle('Centres d’intérêt', slice.isContinuation))}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {items.slice(0, 6).map((it, idx) => {
                  const Icon = getInterestLucideIcon(it, idx);
                  return (
                    <div key={idx} data-cv-item={slice.startIndex + idx} className="flex flex-col items-center gap-1 min-w-[44px]">
                      <Icon className="w-4.5 h-4.5 text-[#141414]" strokeWidth={1.8} />
                      <span className="text-[7.5px] font-medium text-[#222222] text-center leading-tight">
                        {it}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSplitHeading(withContinuationTitle('Réalisations', slice.isContinuation))}
              <div className="space-y-1">
                {items.map((a, idx) => (
                  <p key={idx} data-cv-item={slice.startIndex + idx} className="pl-2.5 border-l-[3.5px] border-[#E4E6E8] text-[8px] leading-[1.38] text-[#262626]">
                    {a}
                  </p>
                ))}
              </div>
            </div>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSplitHeading(withContinuationTitle('Publications', slice.isContinuation))}
              <div className="space-y-1">
                {items.map((p, idx) => (
                  <p key={idx} data-cv-item={slice.startIndex + idx} className="pl-2.5 border-l-[3.5px] border-[#E4E6E8] text-[8px] leading-[1.38] text-[#262626]">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        data-next-aside-top="24"
        data-next-main-top="24"
        data-bottom-safe="18"
        className="relative flex w-full h-full bg-white text-[#141414] overflow-hidden px-6 py-5 gap-6"
        style={{ fontFamily }}
      >
        {renderTopo()}

        {/* Colonne gauche */}
        <div className={`relative z-10 w-[39%] shrink-0 flex flex-col ${tight ? 'space-y-3' : 'space-y-3.5'}`}>
          {isFirstPage && (
            <div className="relative pt-[68px]">
              <div
                className="w-[106px] h-[106px] rounded-full overflow-hidden absolute top-0 left-1/2 -translate-x-1/2 z-10 shadow-sm border-[3px] border-white bg-[#EAECEF]"
              >
                {renderAvatarImage('w-full h-full', '#141414', yellow, { fontSize: '28px' })}
              </div>
              <div
                className="pt-12 pb-4 px-4"
                style={{ backgroundColor: yellow, color: yellowInk }}
              >
                <div className="w-full h-[2.5px] bg-[#141414] mb-3" />
                <h1 className="text-[20px] font-extrabold leading-[1.08] tracking-[-0.01em]">
                  {doc.personal.fullName || 'Nom Prénom'}
                </h1>
                {doc.personal.title && (
                  <p className="text-[8.8px] font-medium mt-1.5 pb-3 border-b border-[#141414]/35">
                    {doc.personal.title}
                  </p>
                )}
                {doc.personal.summary?.trim() && (
                  <p className="text-[7.9px] leading-[1.45] mt-2.5">
                    {doc.personal.summary.trim()}
                  </p>
                )}
              </div>
            </div>
          )}
          {asideSlices.map(renderArchAside)}
        </div>

        {/* Colonne droite */}
        <div className={`relative z-10 flex-1 min-w-0 flex flex-col ${tight ? 'space-y-3' : 'space-y-3.5'}`}>
          {isFirstPage && contactItems.length > 0 && (
            <div>
              {renderSplitHeading('Coordonnées')}
              <div className="space-y-1">
                {contactItems.map(({ key, label, val }) => (
                  <div key={key} className="grid grid-cols-[54px_8px_1fr] items-start text-[8px] leading-snug">
                    <span className="font-bold text-[#141414]">{label}</span>
                    <span className="font-bold text-[#141414]">:</span>
                    <span className="text-[#262626] break-all">{val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mainSlices.map(renderArchMain)}

          {totalPages > 1 && (
            <div
              data-cv-repeat-bottom="true"
              className="mt-auto pt-1 flex items-center justify-end text-[7.5px] font-mono text-[#6B7280]"
            >
              Page {pageNum} / {totalPages}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 26 : ÉDITORIAL FRAMBOISE (Crème #FAF8F0, Framboise #C21D4C, Chartreuse #DFE98F)
     ============================================================================ */
  if (template.layout === 'berry-editorial') {
    const cream = '#FAF8F0';
    const berry = accent || '#C21D4C';
    const chartreuse = '#DFE98F';

    const asideOrder = filterOrderedKeys(activeSections, [
      'profile',
      'education',
      'skills',
      'languages',
      'certifications',
      'interests',
      'references',
    ]);
    const mainOrder = filterOrderedKeys(activeSections, [
      'experiences',
      'internships',
      'projects',
      'volunteering',
      'achievements',
      'publications',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderSwissHeading = (label: string) => (
      <h3
        data-cv-sec-head="true"
        className="text-[11px] font-extrabold uppercase tracking-[0.02em] text-[#1C1C1C] py-1.5 border-y border-[#1C1C1C] mb-2.5"
      >
        {label}
      </h3>
    );

    const renderBerryAside = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const paras = sliceItemsForPage(summaryParagraphs, slice);
          if (!paras.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSwissHeading(withContinuationTitle('Profil', slice.isContinuation))}
              <div className="space-y-1.5">
                {paras.map((p, idx) => (
                  <p key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.1px] leading-[1.48] text-[#242424]">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          );
        }
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSwissHeading(withContinuationTitle('Formation', slice.isContinuation))}
              <div className="space-y-2">
                {items.map((edu, idx) => (
                  <div key={edu.id || idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.6px] font-bold text-[#1C1C1C] leading-tight">{edu.degree}</p>
                    <p className="text-[8px] text-[#383838] mt-0.5">
                      {[edu.school, edu.year].filter(Boolean).join(' | ')}
                    </p>
                    {edu.details && <p className="text-[7.5px] text-[#555555] mt-0.5">{edu.details}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSwissHeading(withContinuationTitle('Compétences', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#1C1C1C]">
                {items.map((sk, idx) => (
                  <li key={sk.id || idx} data-cv-item={slice.startIndex + idx} className="text-[8.2px] text-[#242424] leading-snug">
                    {sk.name}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSwissHeading(withContinuationTitle('Langues', slice.isContinuation))}
              <ul className="space-y-1">
                {items.map((l, idx) => (
                  <li key={l.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-center justify-between text-[8.1px] text-[#242424]">
                    <span className="font-medium">{l.name}</span>
                    <span className="text-[#525252]">{l.level}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSwissHeading(withContinuationTitle('Certifications', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#1C1C1C]">
                {items.map((c, idx) => (
                  <li key={c.id || idx} data-cv-item={slice.startIndex + idx} className="text-[8px] text-[#242424] leading-snug">
                    <span className="font-semibold">{c.title}</span>
                    {c.year ? ` (${c.year})` : ''}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSwissHeading(withContinuationTitle('Intérêts', slice.isContinuation))}
              <p className="text-[8.1px] text-[#242424] leading-snug">{items.join(' · ')}</p>
            </div>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSwissHeading(withContinuationTitle('Références', slice.isContinuation))}
              <div className="space-y-1.5">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.1px] font-bold text-[#1C1C1C]">{r.name}</p>
                    {r.detail && <p className="text-[7.5px] text-[#454545]">{r.detail}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        default:
          return null;
      }
    };

    const renderBerryEntries = (
      key: CVSectionKey,
      title: string,
      entries: { id?: string; role: string; company: string; period: string; description: string }[],
      slice: ColumnSectionSlice
    ) => {
      const items = sliceItemsForPage(entries, slice);
      if (!items.length) return null;
      return (
        <div key={key} data-cv-sec={key} data-cv-col="main">
          {renderSwissHeading(withContinuationTitle(title, slice.isContinuation))}
          <div className={tight ? 'space-y-3' : 'space-y-4'}>
            {items.map((item, idx) => {
              const bullets = splitDescriptionBullets(item.description);
              return (
                <div key={item.id || idx} data-cv-item={slice.startIndex + idx}>
                  <p className="text-[9.2px] font-bold text-[#1C1C1C] leading-tight">{item.role}</p>
                  <p className="text-[8px] text-[#3E3E3E] mt-0.5">
                    {[item.company, item.period].filter(Boolean).join(' | ')}
                  </p>
                  {bullets.length > 0 && (
                    <ul className="mt-1.5 space-y-1 pl-3.5 list-disc marker:text-[#1C1C1C]">
                      {bullets.map((b, bi) => (
                        <li key={bi} className="text-[8.1px] leading-[1.4] text-[#242424]">
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    };

    const renderBerryMain = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'experiences':
          return renderBerryEntries(key, 'Expérience', doc.experiences, slice);
        case 'internships':
          return renderBerryEntries(key, 'Stages', doc.internships, slice);
        case 'volunteering':
          return renderBerryEntries(key, 'Bénévolat', doc.volunteering, slice);
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice);
          if (!items.length) return null;
          return renderBerryEntries(
            key,
            'Projets',
            items.map((p) => ({
              id: p.id,
              role: p.title,
              company: p.role || '',
              period: p.period || '',
              description: p.description,
            })),
            { ...slice, startIndex: 0, endIndex: items.length }
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSwissHeading(withContinuationTitle('Réalisations', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#1C1C1C]">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.1px] leading-[1.4] text-[#242424]">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSwissHeading(withContinuationTitle('Publications', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#1C1C1C]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.1px] leading-[1.4] text-[#242424]">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        data-next-aside-top="24"
        data-next-main-top="24"
        data-bottom-safe="18"
        className="relative flex flex-col w-full h-full px-7 py-6 text-[#1C1C1C]"
        style={{ fontFamily, backgroundColor: cream }}
      >
        {isFirstPage && (
          <div className="relative flex items-start gap-6 pb-6 shrink-0">
            <div
              className="w-[186px] h-[182px] shrink-0 overflow-hidden border-[1.25px] border-[#1C1C1C] bg-[#EAE6D8]"
            >
              {renderAvatarImage('w-full h-full', berry, '#FFFFFF', { fontSize: '38px' })}
            </div>

            <div className="flex-1 min-w-0 pt-1">
              <div className="flex items-center gap-1.5 mb-3">
                <span className="w-2.5 h-2.5 rounded-full border border-[#1C1C1C]" style={{ backgroundColor: berry }} />
                <span className="w-2.5 h-2.5 rounded-full border border-[#1C1C1C]" style={{ backgroundColor: cream }} />
                <span className="w-2.5 h-2.5 rounded-full border border-[#1C1C1C]" style={{ backgroundColor: chartreuse }} />
              </div>
              <h1
                className="text-[31px] font-bold leading-[0.95] tracking-[-0.02em]"
                style={{ color: berry }}
              >
                <span className="block">{nameSplit.first}</span>
                {nameSplit.rest && <span className="block">{nameSplit.rest}</span>}
              </h1>

              {doc.personal.title && (
                <div
                  className="relative -ml-14 mt-4 px-4 py-2.5"
                  style={{
                    backgroundColor: chartreuse,
                    backgroundImage:
                      'linear-gradient(to right, rgba(28,28,28,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(28,28,28,0.08) 1px, transparent 1px)',
                    backgroundSize: '18px 18px',
                  }}
                >
                  {/* Repères de coupe architecturaux */}
                  <span className="absolute top-0 left-0 w-2 h-2 border-t-[1.8px] border-l-[1.8px] border-[#1C1C1C]" />
                  <span className="absolute top-0 right-0 w-2 h-2 border-t-[1.8px] border-r-[1.8px] border-[#1C1C1C]" />
                  <span className="absolute bottom-0 left-0 w-2 h-2 border-b-[1.8px] border-l-[1.8px] border-[#1C1C1C]" />
                  <span className="absolute bottom-0 right-0 w-2 h-2 border-b-[1.8px] border-r-[1.8px] border-[#1C1C1C]" />
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#1C1C1C] text-center">
                    {doc.personal.title}
                  </p>
                </div>
              )}

              {contactItems.length > 0 && (
                <div className="mt-3.5 space-y-0.5">
                  {contactItems.map(({ key, val }) => (
                    <p key={key} className="text-[8.1px] text-[#242424] leading-snug break-all">
                      {val}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-1 min-h-0 gap-7">
          <div className={`w-[40%] shrink-0 ${tight ? 'space-y-3' : 'space-y-4'}`}>
            {asideSlices.map(renderBerryAside)}
          </div>
          <div className={`flex-1 min-w-0 ${tight ? 'space-y-3' : 'space-y-4'}`}>
            {mainSlices.map(renderBerryMain)}
          </div>
        </div>

        {totalPages > 1 && (
          <div
            data-cv-repeat-bottom="true"
            className="shrink-0 pt-2 flex items-center justify-end text-[7.5px] font-mono text-[#6B675B]"
          >
            Page {pageNum} / {totalPages}
          </div>
        )}
      </div>
    );
  }

  /* ============================================================================
     MODÈLE 27 : ARDOISE EXÉCUTIF (Ardoise #3B4657, Barre contact pilule, Réf duo)
     ============================================================================ */
  if (template.layout === 'slate-executive') {
    const slate = accent || '#3B4657';
    const slateInk = getContrastInk(slate, '#FFFFFF');

    const asideOrder = filterOrderedKeys(activeSections, [
      'education',
      'certifications',
      'skills',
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
      'references',
    ]);

    const asideSlices = getPageColumnSlices(props, 'aside', asideOrder);
    const mainSlices = getPageColumnSlices(props, 'main', mainOrder);

    const renderSlateAsideHeading = (label: string) => (
      <div data-cv-sec-head="true" className="mb-2">
        <h3 className="text-[11px] font-bold tracking-[0.04em]" style={{ color: slateInk }}>
          {label}
        </h3>
        <div
          className="h-[1px] w-full mt-1"
          style={{ backgroundColor: slateInk, opacity: 0.45 }}
        />
      </div>
    );

    const renderSlateMainHeading = (label: string) => (
      <div data-cv-sec-head="true" className="mb-2">
        <h3 className="text-[11px] font-bold tracking-[0.05em]" style={{ color: slate }}>
          {label}
        </h3>
        <div className="h-[1px] w-full mt-1" style={{ backgroundColor: slate, opacity: 0.4 }} />
      </div>
    );

    const renderSlateAside = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'education': {
          const items = sliceItemsForPage(doc.education, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSlateAsideHeading(withContinuationTitle('Formation', slice.isContinuation))}
              <div className="space-y-2.5">
                {items.map((edu, idx) => (
                  <div key={edu.id || idx} data-cv-item={slice.startIndex + idx} style={{ color: slateInk }}>
                    <p className="text-[8.8px] font-bold leading-tight">{edu.degree}</p>
                    <p className="text-[7.9px] opacity-85 leading-snug mt-0.5">{edu.school}</p>
                    {edu.year && <p className="text-[7.5px] opacity-75">{edu.year}</p>}
                    {edu.details && <p className="text-[7.4px] opacity-70">{edu.details}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        case 'certifications': {
          const items = sliceItemsForPage(doc.certifications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSlateAsideHeading(withContinuationTitle('Certifications', slice.isContinuation))}
              <ul className="space-y-1.5 pl-3 list-disc" style={{ color: slateInk }}>
                {items.map((c, idx) => (
                  <li key={c.id || idx} data-cv-item={slice.startIndex + idx} className="text-[8px] leading-snug opacity-90">
                    {c.title}
                    {c.year ? ` (${c.year})` : ''}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'skills': {
          const items = sliceItemsForPage(doc.skills, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSlateAsideHeading(withContinuationTitle('Compétences', slice.isContinuation))}
              <ul className="space-y-1" style={{ color: slateInk }}>
                {items.map((sk, idx) => (
                  <li key={sk.id || idx} data-cv-item={slice.startIndex + idx} className="text-[8.2px] opacity-90 leading-snug">
                    {sk.name}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'languages': {
          const items = sliceItemsForPage(doc.languages, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSlateAsideHeading(withContinuationTitle('Langues', slice.isContinuation))}
              <ul className="space-y-1" style={{ color: slateInk }}>
                {items.map((l, idx) => (
                  <li key={l.id || idx} data-cv-item={slice.startIndex + idx} className="flex items-center justify-between gap-2 text-[8.2px] opacity-90">
                    <span className="truncate">{l.name}</span>
                    <span className="text-[7.2px] opacity-75 shrink-0">{l.level}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'interests': {
          const items = sliceItemsForPage(cleanInterests, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="aside">
              {renderSlateAsideHeading(withContinuationTitle('Centres d’intérêt', slice.isContinuation))}
              <p className="text-[8px] opacity-90 leading-snug" style={{ color: slateInk }}>
                {items.join(' · ')}
              </p>
            </div>
          );
        }
        default:
          return null;
      }
    };

    const renderSlateEntries = (
      key: CVSectionKey,
      title: string,
      entries: { id?: string; role: string; company: string; period: string; description: string }[],
      slice: ColumnSectionSlice
    ) => {
      const items = sliceItemsForPage(entries, slice);
      if (!items.length) return null;
      return (
        <div key={key} data-cv-sec={key} data-cv-col="main">
          {renderSlateMainHeading(withContinuationTitle(title, slice.isContinuation))}
          <div className={tight ? 'space-y-2.5' : 'space-y-3'}>
            {items.map((item, idx) => {
              const bullets = splitDescriptionBullets(item.description);
              return (
                <div key={item.id || idx} data-cv-item={slice.startIndex + idx}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[9.2px] font-bold text-[#1E242E] leading-tight">{item.role}</p>
                    {item.period && (
                      <span className="text-[7.9px] font-medium text-[#374151] whitespace-nowrap shrink-0">
                        {item.period}
                      </span>
                    )}
                  </div>
                  {item.company && <p className="text-[8.1px] text-[#4B5563] mt-0.5">{item.company}</p>}
                  {bullets.length === 1 ? (
                    <p className="text-[8px] leading-[1.42] text-[#2F3640] mt-1">{bullets[0]}</p>
                  ) : bullets.length > 1 ? (
                    <ul className="mt-1 space-y-0.5 pl-3.5 list-disc marker:text-[#3B4657]">
                      {bullets.map((b, bi) => (
                        <li key={bi} className="text-[8px] leading-[1.38] text-[#2F3640]">
                          {b}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      );
    };

    const renderSlateMain = (slice: ColumnSectionSlice) => {
      const key = slice.id as CVSectionKey;
      switch (key) {
        case 'profile': {
          const paras = sliceItemsForPage(summaryParagraphs, slice);
          if (!paras.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSlateMainHeading(withContinuationTitle('À propos', slice.isContinuation))}
              <div className="space-y-1">
                {paras.map((p, idx) => (
                  <p key={idx} data-cv-item={slice.startIndex + idx} className="text-[8.1px] leading-[1.46] text-[#2F3640]">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          );
        }
        case 'experiences':
          return renderSlateEntries(key, 'Expériences', doc.experiences, slice);
        case 'internships':
          return renderSlateEntries(key, 'Stages', doc.internships, slice);
        case 'volunteering':
          return renderSlateEntries(key, 'Engagement associatif', doc.volunteering, slice);
        case 'projects': {
          const items = sliceItemsForPage(doc.projects, slice);
          if (!items.length) return null;
          return renderSlateEntries(
            key,
            'Projets',
            items.map((p) => ({
              id: p.id,
              role: p.title,
              company: p.role || '',
              period: p.period || '',
              description: p.description,
            })),
            { ...slice, startIndex: 0, endIndex: items.length }
          );
        }
        case 'achievements': {
          const items = sliceItemsForPage(cleanAchievements, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSlateMainHeading(withContinuationTitle('Réalisations', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#3B4657]">
                {items.map((a, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8px] leading-[1.38] text-[#2F3640]">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'publications': {
          const items = sliceItemsForPage(cleanPublications, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSlateMainHeading(withContinuationTitle('Publications', slice.isContinuation))}
              <ul className="space-y-1 pl-3.5 list-disc marker:text-[#3B4657]">
                {items.map((p, idx) => (
                  <li key={idx} data-cv-item={slice.startIndex + idx} className="text-[8px] leading-[1.38] text-[#2F3640]">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        case 'references': {
          const items = sliceItemsForPage(refs, slice);
          if (!items.length) return null;
          return (
            <div key={key} data-cv-sec={key} data-cv-col="main">
              {renderSlateMainHeading(withContinuationTitle('Références', slice.isContinuation))}
              <div className="grid grid-cols-2 gap-4">
                {items.map((r, idx) => (
                  <div key={idx} data-cv-item={slice.startIndex + idx}>
                    <p className="text-[8.2px] font-bold text-[#1E242E] leading-tight">{r.name}</p>
                    {r.detail && <p className="text-[7.6px] text-[#374151] mt-0.5">{r.detail}</p>}
                    {r.meta && <p className="text-[7.4px] text-[#4B5563]">{r.meta}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        default:
          return null;
      }
    };

    return (
      <div
        data-next-aside-top="24"
        data-next-main-top="24"
        data-bottom-safe="18"
        className="relative flex flex-col w-full h-full bg-white text-[#1E242E]"
        style={{ fontFamily }}
      >
        {isFirstPage && (
          <div className="shrink-0">
            <div className="flex items-center">
              <div
                className="w-[36%] shrink-0 h-[128px] rounded-br-[36px] flex items-center justify-center"
                style={{ backgroundColor: slate }}
              >
                <div className="w-[96px] h-[96px] rounded-full overflow-hidden border-[3px] border-white/55 shadow-sm bg-[#CFD6E0]">
                  {renderAvatarImage('w-full h-full', '#FFFFFF', slate, { fontSize: '28px' })}
                </div>
              </div>
              <div className="flex-1 min-w-0 px-7">
                <h1
                  className="text-[25px] font-extrabold uppercase tracking-[0.04em] leading-[1.06]"
                  style={{ color: slate }}
                >
                  <span className="block">{nameSplit.first}</span>
                  {nameSplit.rest && <span className="block">{nameSplit.rest}</span>}
                </h1>
                {doc.personal.title && (
                  <p className="text-[9.5px] uppercase tracking-[0.18em] text-[#4A5568] mt-1.5 font-medium">
                    {doc.personal.title}
                  </p>
                )}
              </div>
            </div>

            {contactItems.length > 0 && (
              <div className="px-3.5 py-2.5">
                <div
                  className="rounded-full px-5 py-2 flex flex-wrap items-center justify-around gap-x-3 gap-y-1 shadow-xs"
                  style={{ backgroundColor: slate, color: slateInk }}
                >
                  {contactItems.map(({ key, val, Icon }) => {
                    const DisplayIcon = key === 'loc' ? Home : Icon;
                    return (
                      <div key={key} className="flex items-center gap-1.5 min-w-0">
                        <DisplayIcon className="w-2.5 h-2.5 shrink-0 opacity-90" strokeWidth={2.2} />
                        <span className="text-[7.2px] leading-tight truncate max-w-[112px]">{val}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div className={`flex flex-1 min-h-0 ${isFirstPage ? 'pt-0.5' : 'pt-4'}`}>
          <div
            className="w-[36%] shrink-0 rounded-tr-[32px] px-6 pt-5 pb-5 space-y-3.5"
            style={{ backgroundColor: slate }}
          >
            {asideSlices.map(renderSlateAside)}
          </div>
          <div className={`flex-1 min-w-0 px-6 ${isFirstPage ? 'pt-3' : 'pt-2'} pb-5 ${tight ? 'space-y-3' : 'space-y-3.5'}`}>
            {mainSlices.map(renderSlateMain)}
          </div>
        </div>

        {totalPages > 1 && (
          <div
            data-cv-repeat-bottom="true"
            className="shrink-0 px-6 py-1.5 flex items-center justify-end text-[7.5px] font-mono text-[#64748B]"
          >
            Page {pageNum} / {totalPages}
          </div>
        )}
      </div>
    );
  }

  return null;
}
