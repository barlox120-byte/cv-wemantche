import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CVDocument, CVTemplate } from '../../types/wemantche';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import {
  A4_CANONICAL_H,
  A4_CANONICAL_W,
  A4PageSheet,
  CVDensityLevel,
  getFontFamily,
  getOrderedActiveSections,
  parseReferences,
  SAFE_BOTTOM_MARGIN_PX,
  splitNameParts,
  TemplateRenderProps,
} from './cvShared';
import {
  buildMultiPageCVPlan,
  CVPagePlan,
  getPageTwoOverflowHeight,
  MeasuredItemSpan,
  MeasuredSectionBlock,
} from '../../utils/cvPagination';
import { renderClassicAndDarkTemplate } from './templates/classicAndDark';
import { renderCreativeAndBentoTemplate } from './templates/creativeAndBento';
import { renderNewCollectionTemplate } from './templates/newCollections';
import { renderEditorialAndModernTemplate } from './templates/editorialAndModern';

interface CVRendererProps {
  doc: CVDocument;
  templateOverride?: CVTemplate;
  className?: string;
  /** Optional limit for compact thumbnail previews (e.g. maxPages={1}) */
  maxPages?: number;
  /** Optional single 0-based page selector (e.g. interactive Home A4 preview pager) */
  pageIndex?: number;
  /** Reports total paginated A4 sheet count to parent UI */
  onPageCountChange?: (totalPages: number) => void;
}

interface MeasureResult {
  key: string;
  density: CVDensityLevel;
  pages: CVPagePlan[];
}

function collectMeasuredSections(
  rootEl: HTMLElement,
  col: 'aside' | 'main' | 'bottom'
): {
  sections: MeasuredSectionBlock[];
  firstSecTop: number | null;
  lastSecBottom: number | null;
} {
  const rootRect = rootEl.getBoundingClientRect();
  const secEls = Array.from(
    rootEl.querySelectorAll<HTMLElement>(`[data-cv-sec][data-cv-col="${col}"]`)
  );

  if (secEls.length === 0) {
    return { sections: [], firstSecTop: null, lastSecBottom: null };
  }

  const sections: MeasuredSectionBlock[] = [];
  let firstSecTop: number | null = null;
  let lastSecBottom: number | null = null;

  for (let i = 0; i < secEls.length; i += 1) {
    const el = secEls[i];
    const id = el.dataset.cvSec || `sec-${i}`;
    const rect = el.getBoundingClientRect();
    const topRel = rect.top - rootRect.top;
    const bottomRel = rect.bottom - rootRect.top;
    if (firstSecTop === null) firstSecTop = topRel;
    lastSecBottom = bottomRel;

    let gapAfter = 0;
    if (i + 1 < secEls.length) {
      const nextRect = secEls[i + 1].getBoundingClientRect();
      gapAfter = Math.max(0, nextRect.top - rect.bottom);
    }

    const itemEls = Array.from(el.querySelectorAll<HTMLElement>('[data-cv-item]'));
    if (itemEls.length === 0) {
      sections.push({
        id,
        totalHeight: Math.max(0, rect.height),
        headingHeight: Math.max(0, rect.height),
        continuationHeadingHeight: Math.max(0, rect.height),
        gapAfter,
        items: [],
      });
      continue;
    }

    const firstItemRect = itemEls[0].getBoundingClientRect();
    const headingHeight = Math.max(0, firstItemRect.top - rect.top);
    let maxItemBottom = firstItemRect.bottom;
    const items: MeasuredItemSpan[] = itemEls.map((it) => {
      const r = it.getBoundingClientRect();
      if (r.bottom > maxItemBottom) maxItemBottom = r.bottom;
      return {
        top: Math.max(0, r.top - firstItemRect.top),
        bottom: Math.max(0, r.bottom - firstItemRect.top),
      };
    });
    const tailHeight = Math.max(0, rect.bottom - maxItemBottom);

    sections.push({
      id,
      totalHeight: Math.max(0, rect.height),
      headingHeight,
      continuationHeadingHeight: headingHeight,
      tailHeight,
      gapAfter,
      items,
      minFirstChunkItems: 1,
    });
  }

  return { sections, firstSecTop, lastSecBottom };
}

function measureDomIntoPagePlans(rootEl: HTMLElement): {
  plans: CVPagePlan[];
  sectionsById: Map<string, MeasuredSectionBlock>;
} {
  const sheetRoot =
    (rootEl.firstElementChild as HTMLElement | null) || rootEl;
  const rootRect = sheetRoot.getBoundingClientRect();

  const asideCollected = collectMeasuredSections(sheetRoot, 'aside');
  const mainCollected = collectMeasuredSections(sheetRoot, 'main');
  const bottomCollected = collectMeasuredSections(sheetRoot, 'bottom');

  const measureBottomHeights = (selector: string) => {
    const els = Array.from(sheetRoot.querySelectorAll<HTMLElement>(selector));
    return els.reduce((sum, el) => {
      const cs = window.getComputedStyle(el);
      const mt = parseFloat(cs.marginTop || '0') || 0;
      const mb = parseFloat(cs.marginBottom || '0') || 0;
      let parentGap = 0;
      if (el.parentElement) {
        const pcs = window.getComputedStyle(el.parentElement);
        const gap = parseFloat(pcs.rowGap || '0') || 0;
        if (el.parentElement.children.length > 1 && gap > 0) {
          parentGap = gap;
        }
      }
      return sum + el.getBoundingClientRect().height + mt + mb + parentGap;
    }, 0);
  };

  // Explicit per-template layout hints exported via data attributes
  const nextAsideTopAttr = Number(sheetRoot.dataset.nextAsideTop || '24');
  const nextMainTopAttr = Number(sheetRoot.dataset.nextMainTop || '44');
  const nextBottomTopAttr = Number(sheetRoot.dataset.nextBottomTop || '44');
  const safeBottomAttr = Number(
    sheetRoot.dataset.bottomSafe || String(SAFE_BOTTOM_MARGIN_PX)
  );

  // Page 1 top offsets before first section starts
  const asideP1TopH =
    asideCollected.firstSecTop !== null ? Math.max(0, asideCollected.firstSecTop) : 0;
  const mainP1TopH =
    mainCollected.firstSecTop !== null ? Math.max(0, mainCollected.firstSecTop) : 0;

  // Bottom chrome heights (Page-1-only blocks vs repeating per-page decorations)
  const repeatBottomH = measureBottomHeights('[data-cv-repeat-bottom]');
  const asideP1BottomH = measureBottomHeights('[data-cv-p1-bottom="aside"]');
  const mainP1BottomH = measureBottomHeights('[data-cv-p1-bottom="main"]');
  const pageP1BottomH = measureBottomHeights('[data-cv-p1-bottom="page"]');

  // Walk ancestor paddingBottom + borderBottomWidth from section parent up to sheetRoot
  const measureChainBottomChrome = (col: 'aside' | 'main' | 'bottom') => {
    const firstSec = sheetRoot.querySelector<HTMLElement>(
      `[data-cv-sec][data-cv-col="${col}"]`
    );
    if (!firstSec) return safeBottomAttr;
    let total = 0;
    let cur: HTMLElement | null = firstSec.parentElement;
    while (cur) {
      const style = window.getComputedStyle(cur);
      total +=
        (parseFloat(style.paddingBottom || '0') || 0) +
        (parseFloat(style.borderBottomWidth || '0') || 0);
      if (cur === sheetRoot) break;
      cur = cur.parentElement;
    }
    return Math.max(safeBottomAttr, total);
  };

  const asideColPadB = measureChainBottomChrome('aside');
  const mainColPadB = measureChainBottomChrome('main');
  const bottomColPadB = measureChainBottomChrome('bottom');
  const SUBPIXEL_CUSHION_PX = 1.5;

  const asideFirstAvail =
    A4_CANONICAL_H -
    asideP1TopH -
    asideColPadB -
    asideP1BottomH -
    pageP1BottomH -
    repeatBottomH -
    SUBPIXEL_CUSHION_PX;
  const asideNextAvail =
    A4_CANONICAL_H -
    nextAsideTopAttr -
    asideColPadB -
    repeatBottomH -
    SUBPIXEL_CUSHION_PX;

  const mainFirstAvail =
    A4_CANONICAL_H -
    mainP1TopH -
    mainColPadB -
    mainP1BottomH -
    pageP1BottomH -
    repeatBottomH -
    SUBPIXEL_CUSHION_PX;
  const mainNextAvail =
    A4_CANONICAL_H -
    nextMainTopAttr -
    mainColPadB -
    repeatBottomH -
    SUBPIXEL_CUSHION_PX;

  // Guard edge case: if rootRect itself is 0 (hidden parent), return safe single-page fallback
  if (rootRect.width <= 0) {
    return {
      plans: [
        {
          pageIndex: 0,
          totalPages: 1,
          isFirstPage: true,
          isLastPage: true,
          aside: asideCollected.sections.map((s) => ({
            id: s.id,
            startIndex: 0,
            endIndex: s.items.length || Number.MAX_SAFE_INTEGER,
            isContinuation: false,
          })),
          main: mainCollected.sections.map((s) => ({
            id: s.id,
            startIndex: 0,
            endIndex: s.items.length || Number.MAX_SAFE_INTEGER,
            isContinuation: false,
          })),
          bottom: bottomCollected.sections.map((s) => ({
            id: s.id,
            startIndex: 0,
            endIndex: s.items.length || Number.MAX_SAFE_INTEGER,
            isContinuation: false,
          })),
        },
      ],
      sectionsById: new Map(),
    };
  }

  const plans = buildMultiPageCVPlan({
    asideSections: asideCollected.sections,
    asideBudget: {
      firstPageAvailH: asideFirstAvail,
      nextPageAvailH: asideNextAvail,
    },
    mainSections: mainCollected.sections,
    mainBudget: {
      firstPageAvailH: mainFirstAvail,
      nextPageAvailH: mainNextAvail,
    },
    bottomSections: bottomCollected.sections,
    bottomContinuationHeaderH: nextBottomTopAttr,
    bottomFooterReserveH:
      bottomColPadB + repeatBottomH + SUBPIXEL_CUSHION_PX,
    safetySlackPx: 2,
  });

  const sectionsById = new Map<string, MeasuredSectionBlock>();
  for (const s of [
    ...asideCollected.sections,
    ...mainCollected.sections,
    ...bottomCollected.sections,
  ]) {
    sectionsById.set(s.id, s);
  }

  return { plans, sectionsById };
}

export function CVRenderer({
  doc,
  templateOverride,
  className = '',
  maxPages,
  pageIndex,
  onPageCountChange,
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

  const { first: firstName, rest: lastName } = splitNameParts(
    doc.personal.fullName
  );
  const refs = parseReferences(doc.references);
  const activeSections = getOrderedActiveSections(doc);
  const isDense = activeSections.length >= 8;
  const baseDensity: CVDensityLevel = activeSections.length >= 10 ? 1 : 0;

  const cleanPublications = (doc.publications || []).filter((p) => p?.trim());
  const cleanAchievements = (doc.achievements || []).filter((a) => a?.trim());
  const cleanInterests = (doc.interests || []).filter((i) => i?.trim());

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

  // Full deterministic layout signature (captures all fields & lengths so measurement re-runs cleanly)
  const layoutKey = useMemo(
    () =>
      [
        template.id,
        accent,
        baseDensity,
        activeSections.join(','),
        doc.personal.fullName,
        doc.personal.title,
        doc.personal.email,
        doc.personal.phone,
        doc.personal.location,
        doc.personal.linkedin || '',
        doc.personal.website || '',
        doc.personal.summary,
        (doc.experiences || [])
          .map((e) => `${e.id}:${e.role}:${e.company}:${e.period}:${e.description}`)
          .join('|'),
        (doc.education || [])
          .map((e) => `${e.id}:${e.degree}:${e.school}:${e.year}:${e.details || ''}`)
          .join('|'),
        (doc.skills || []).map((s) => `${s.id}:${s.name}:${s.level}`).join('|'),
        (doc.languages || []).map((l) => `${l.id}:${l.name}:${l.level}`).join('|'),
        (doc.certifications || [])
          .map((c) => `${c.id}:${c.title}:${c.issuer}:${c.year}`)
          .join('|'),
        (doc.projects || [])
          .map((p) => `${p.id}:${p.title}:${p.role || ''}:${p.period || ''}:${p.description}`)
          .join('|'),
        (doc.internships || [])
          .map((e) => `${e.id}:${e.role}:${e.company}:${e.period}:${e.description}`)
          .join('|'),
        (doc.volunteering || [])
          .map((e) => `${e.id}:${e.role}:${e.company}:${e.period}:${e.description}`)
          .join('|'),
        cleanPublications.join('|'),
        cleanAchievements.join('|'),
        cleanInterests.join('|'),
        doc.references || '',
      ].join('::'),
    [
      template.id,
      accent,
      baseDensity,
      activeSections,
      doc,
      cleanPublications,
      cleanAchievements,
      cleanInterests,
    ]
  );

  const measureRef = useRef<HTMLDivElement | null>(null);
  const [measureState, setMeasureState] = useState<MeasureResult | null>(null);

  const effectiveDensity: CVDensityLevel =
    measureState && measureState.key === layoutKey
      ? measureState.density
      : baseDensity;

  useLayoutEffect(() => {
    const runMeasure = () => {
      const rootEl = measureRef.current;
      if (!rootEl) return;

      const { plans, sectionsById } = measureDomIntoPagePlans(rootEl);

      // Progressive single-page auto-fit: eliminate awkward mostly-empty Page 2 tails
      const overflowH = getPageTwoOverflowHeight(plans, sectionsById);
      const nextDensity: CVDensityLevel | null =
        effectiveDensity === 0 && overflowH <= 58
          ? 1
          : effectiveDensity === 1 && overflowH <= 86
            ? 2
            : effectiveDensity === 2 && overflowH <= 112
              ? 3
              : null;

      if (nextDensity !== null) {
        setMeasureState({
          key: layoutKey,
          density: nextDensity,
          pages: plans,
        });
        return;
      }

      setMeasureState((prev) => {
        if (
          prev &&
          prev.key === layoutKey &&
          prev.density === effectiveDensity &&
          JSON.stringify(prev.pages) === JSON.stringify(plans)
        ) {
          return prev;
        }
        return {
          key: layoutKey,
          density: effectiveDensity,
          pages: plans,
        };
      });

      onPageCountChange?.(plans.length);
    };

    runMeasure();

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) runMeasure();
      });
    }
    return () => {
      cancelled = true;
    };
  }, [layoutKey, effectiveDensity, onPageCountChange]);

  const sheetBg = template.vars.page || '#FFFFFF';

  const renderTemplate = (extra: {
    isMeasurePass?: boolean;
    pageSlice?: CVPagePlan;
  }) => {
    const sharedProps: TemplateRenderProps = {
      doc,
      template,
      accent,
      fontFamily,
      initials,
      firstName,
      lastName,
      refs,
      activeSections,
      isDense,
      density: effectiveDensity,
      cleanPublications,
      cleanAchievements,
      cleanInterests,
      renderAvatarImage,
      ...extra,
    };

    return (
      renderClassicAndDarkTemplate(sharedProps) ??
      renderCreativeAndBentoTemplate(sharedProps) ??
      renderNewCollectionTemplate(sharedProps) ??
      renderEditorialAndModernTemplate(sharedProps)
    );
  };

  // Fallback synchronous Page 1 before first layout measurement resolves
  const fallbackPage: CVPagePlan = useMemo(
    () => ({
      pageIndex: 0,
      totalPages: 1,
      isFirstPage: true,
      isLastPage: true,
      aside: activeSections.map((id) => ({
        id,
        startIndex: 0,
        endIndex: Number.MAX_SAFE_INTEGER,
        isContinuation: false,
      })),
      main: activeSections.map((id) => ({
        id,
        startIndex: 0,
        endIndex: Number.MAX_SAFE_INTEGER,
        isContinuation: false,
      })),
      bottom: activeSections.map((id) => ({
        id,
        startIndex: 0,
        endIndex: Number.MAX_SAFE_INTEGER,
        isContinuation: false,
      })),
    }),
    [activeSections]
  );

  const computedPages =
    measureState && measureState.key === layoutKey && measureState.pages.length > 0
      ? measureState.pages
      : [fallbackPage];

  const visiblePages =
    typeof pageIndex === 'number'
      ? [computedPages[Math.max(0, Math.min(pageIndex, computedPages.length - 1))]]
      : typeof maxPages === 'number'
        ? computedPages.slice(0, maxPages)
        : computedPages;

  const measureNode = (
    <div
      ref={measureRef}
      aria-hidden="true"
      data-cv-measure-pass="true"
      data-density={effectiveDensity}
      className="no-print cv-sheet-root pointer-events-none select-none flex flex-col box-border"
      style={{
        position: 'fixed',
        left: '-12000px',
        top: 0,
        width: `${A4_CANONICAL_W}px`,
        visibility: 'hidden',
        zIndex: -1,
        backgroundColor: sheetBg,
      }}
    >
      {renderTemplate({ isMeasurePass: true })}
    </div>
  );

  return (
    <>
      {typeof document !== 'undefined'
        ? createPortal(measureNode, document.body)
        : measureNode}

      {visiblePages.length === 1 ? (
        <A4PageSheet
          pageNumber={visiblePages[0].pageIndex + 1}
          totalPages={visiblePages[0].totalPages}
          isLastSheet={true}
          density={effectiveDensity}
          className={className}
          backgroundColor={sheetBg}
        >
          {renderTemplate({ pageSlice: visiblePages[0] })}
        </A4PageSheet>
      ) : (
        <div className="cv-pages-stack w-full flex flex-col gap-5 print:block print:gap-0">
          {visiblePages.map((page, idx) => (
            <div key={page.pageIndex} className="w-full space-y-1.5 print:space-y-0">
              {visiblePages.length > 1 && (
                <div className="no-print flex items-center justify-between px-1 text-[11px] font-mono tabular-nums text-[#5B7083]">
                  <span>
                    Page {page.pageIndex + 1} / {page.totalPages}
                  </span>
                  <span>210 × 297 mm · A4</span>
                </div>
              )}
              <A4PageSheet
                pageNumber={page.pageIndex + 1}
                totalPages={page.totalPages}
                isLastSheet={idx === visiblePages.length - 1}
                density={effectiveDensity}
                className={className}
                backgroundColor={sheetBg}
              >
                {renderTemplate({ pageSlice: page })}
              </A4PageSheet>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
