export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const A4_CANONICAL_W = 495;
export const A4_CANONICAL_H = 700;

/** Exact canonical pixel scale: 495 / 210 = 2.357142857 px per millimeter */
export const MM_TO_CANONICAL_PX = A4_CANONICAL_W / A4_WIDTH_MM;
export const CANONICAL_PX_TO_MM = A4_WIDTH_MM / A4_CANONICAL_W;

/** Print viewport scale factor: 210mm at 96dpi (793.7008px) / 495px = 1.603436 */
export const A4_PRINT_SCALE = (A4_WIDTH_MM * (96 / 25.4)) / A4_CANONICAL_W;

/** Standard bottom safety breathing margin on every A4 sheet (in mm & canonical px) */
export const SAFE_BOTTOM_MARGIN_MM = 8.5;
export const SAFE_BOTTOM_MARGIN_PX = mmToCanonicalPx(SAFE_BOTTOM_MARGIN_MM);

export function mmToCanonicalPx(mm: number): number {
  return Number((mm * MM_TO_CANONICAL_PX).toFixed(2));
}

export function canonicalPxToMm(px: number): number {
  return Number((px * CANONICAL_PX_TO_MM).toFixed(2));
}

export interface MeasuredItemSpan {
  top: number;
  bottom: number;
}

export interface MeasuredSectionBlock {
  id: string;
  /** Full rendered height of the section when unsplit (in canonical px) */
  totalHeight: number;
  /** Height from section top to the top of its first sliceable item */
  headingHeight: number;
  /** Height used when continued on a subsequent page ("Rubrique (suite)") */
  continuationHeadingHeight: number;
  /** Bottom padding/border inside the section below its lowest item (in canonical px) */
  tailHeight?: number;
  /** Vertical gap after this section before the next sibling section */
  gapAfter: number;
  /** Sliceable item bounds relative to first item top (items[0].top === 0) */
  items: MeasuredItemSpan[];
  /** Optional: keep at least N items on first appearance to avoid orphan headings */
  minFirstChunkItems?: number;
}

export interface ColumnSectionSlice {
  id: string;
  startIndex: number;
  endIndex: number;
  isContinuation: boolean;
}

export interface ColumnBudget {
  firstPageAvailH: number;
  nextPageAvailH: number;
}

export interface CVPagePlan {
  pageIndex: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  aside: ColumnSectionSlice[];
  main: ColumnSectionSlice[];
  bottom: ColumnSectionSlice[];
}

export interface PaginationInput {
  asideSections: MeasuredSectionBlock[];
  asideBudget: ColumnBudget;
  mainSections: MeasuredSectionBlock[];
  mainBudget: ColumnBudget;
  /** Optional full-width trailing blocks (e.g., Bento Confetti bottom cards) */
  bottomSections?: MeasuredSectionBlock[];
  bottomContinuationHeaderH?: number;
  bottomFooterReserveH?: number;
  /** Tolerance in px for rounding/subpixel differences */
  safetySlackPx?: number;
}

const MIN_USABLE_PAGE_H = 72;

function normalizeBudget(budget: ColumnBudget): ColumnBudget {
  return {
    firstPageAvailH: Math.max(MIN_USABLE_PAGE_H, budget.firstPageAvailH),
    nextPageAvailH: Math.max(MIN_USABLE_PAGE_H, budget.nextPageAvailH),
  };
}

/**
 * Splits a single vertical column of sections across pages with:
 * - Zero overflow beyond available page height
 * - Orphan-heading protection (heading + minimum first item never split)
 * - Automatic item-level pagination with continuation markers
 * - Row-safe handling for 2-column grids (items sharing row bounds fit together)
 */
export function paginateColumnSections(
  sections: MeasuredSectionBlock[],
  rawBudget: ColumnBudget,
  safetySlackPx = 2
): { pages: ColumnSectionSlice[][]; lastPageUsedH: number } {
  if (sections.length === 0) {
    return { pages: [[]], lastPageUsedH: 0 };
  }

  const budget = normalizeBudget(rawBudget);
  const pages: ColumnSectionSlice[][] = [[]];
  let pageIndex = 0;
  let remainingH = budget.firstPageAvailH;
  let currentUsedH = 0;

  const advancePage = () => {
    pageIndex += 1;
    pages[pageIndex] = [];
    remainingH = budget.nextPageAvailH;
    currentUsedH = 0;
  };

  for (const sec of sections) {
    const itemCount = sec.items.length;

    // Non-splittable atomic section
    if (itemCount === 0) {
      const needed = Math.max(0, sec.totalHeight);
      if (needed <= remainingH + safetySlackPx || pages[pageIndex].length === 0) {
        pages[pageIndex].push({
          id: sec.id,
          startIndex: 0,
          endIndex: 0,
          isContinuation: false,
        });
        const consumed = needed + Math.max(0, sec.gapAfter);
        remainingH = Math.max(0, remainingH - consumed);
        currentUsedH += consumed;
      } else {
        advancePage();
        pages[pageIndex].push({
          id: sec.id,
          startIndex: 0,
          endIndex: 0,
          isContinuation: false,
        });
        const consumed = needed + Math.max(0, sec.gapAfter);
        remainingH = Math.max(0, remainingH - consumed);
        currentUsedH += consumed;
      }
      continue;
    }

    let cursor = 0;
    let isContinuation = false;

    while (cursor < itemCount) {
      const headH = isContinuation
        ? sec.continuationHeadingHeight
        : sec.headingHeight;
      const tailH = Math.max(0, sec.tailHeight ?? 0);
      const baseTop = sec.items[cursor].top;
      const minChunk = isContinuation
        ? 1
        : Math.min(itemCount - cursor, Math.max(1, sec.minFirstChunkItems ?? 1));
      const minEnd = cursor + minChunk;
      const minNeeded = headH + (sec.items[minEnd - 1].bottom - baseTop) + tailH;

      // Orphan-heading guard: if heading + minimum first item doesn't fit and current page has content, push whole block/chunk to next page
      if (minNeeded > remainingH + safetySlackPx && pages[pageIndex].length > 0) {
        advancePage();
        continue;
      }

      // Greedily fit as many items as possible without crossing remainingH
      let endIndex = minEnd;
      while (endIndex < itemCount) {
        const candidateH = headH + (sec.items[endIndex].bottom - baseTop) + tailH;
        if (candidateH <= remainingH + safetySlackPx) {
          endIndex += 1;
        } else {
          break;
        }
      }

      // If this page is still empty and even minEnd barely fits, emit at least minEnd so loop always makes progress
      const chunkContentH = headH + (sec.items[endIndex - 1].bottom - baseTop) + tailH;

      pages[pageIndex].push({
        id: sec.id,
        startIndex: cursor,
        endIndex,
        isContinuation,
      });

      if (endIndex >= itemCount) {
        const consumed = chunkContentH + Math.max(0, sec.gapAfter);
        remainingH = Math.max(0, remainingH - consumed);
        currentUsedH += consumed;
        cursor = itemCount;
      } else {
        cursor = endIndex;
        isContinuation = true;
        advancePage();
      }
    }
  }

  return { pages, lastPageUsedH: currentUsedH };
}

/**
 * Coordinates independent column pagination (`aside`, `main`, and optional trailing full-width `bottom` track)
 * into unified A4 page plans (`Page 1..N`).
 */
export function buildMultiPageCVPlan(input: PaginationInput): CVPagePlan[] {
  const slack = input.safetySlackPx ?? 2;
  const asideResult = paginateColumnSections(
    input.asideSections,
    input.asideBudget,
    slack
  );
  const mainResult = paginateColumnSections(
    input.mainSections,
    input.mainBudget,
    slack
  );

  const twoColPageCount = Math.max(
    asideResult.pages.length,
    mainResult.pages.length,
    1
  );

  // Align aside and main page arrays to same length
  const asidePages: ColumnSectionSlice[][] = Array.from(
    { length: twoColPageCount },
    (_, i) => asideResult.pages[i] || []
  );
  const mainPages: ColumnSectionSlice[][] = Array.from(
    { length: twoColPageCount },
    (_, i) => mainResult.pages[i] || []
  );
  const bottomPages: ColumnSectionSlice[][] = Array.from(
    { length: twoColPageCount },
    () => []
  );

  // Optional trailing full-width track (starts on last 2-col page if remaining vertical room allows)
  const bottomSections = input.bottomSections || [];
  if (bottomSections.length > 0) {
    const lastIdx = twoColPageCount - 1;
    const availAtLastColPage =
      lastIdx === 0
        ? input.mainBudget.firstPageAvailH
        : input.mainBudget.nextPageAvailH;
    const asideUsedOnLast =
      asideResult.pages.length === twoColPageCount ? asideResult.lastPageUsedH : 0;
    const mainUsedOnLast =
      mainResult.pages.length === twoColPageCount ? mainResult.lastPageUsedH : 0;
    const remainingOnLast = Math.max(
      0,
      availAtLastColPage - Math.max(asideUsedOnLast, mainUsedOnLast) - 8
    );

    const nextPageFullAvail =
      A4_CANONICAL_H -
      (input.bottomContinuationHeaderH ?? 46) -
      (input.bottomFooterReserveH ?? SAFE_BOTTOM_MARGIN_PX);

    // Check if first item/section of bottomSections even fits on last 2-col page; otherwise start fresh page cleanly
    const firstBottomNeeded =
      bottomSections[0].items.length > 0
        ? bottomSections[0].headingHeight +
          (bottomSections[0].items[0].bottom - bottomSections[0].items[0].top)
        : bottomSections[0].totalHeight;

    if (remainingOnLast >= firstBottomNeeded && remainingOnLast >= 54) {
      const bottomResult = paginateColumnSections(
        bottomSections,
        {
          firstPageAvailH: remainingOnLast,
          nextPageAvailH: nextPageFullAvail,
        },
        slack
      );
      bottomResult.pages.forEach((slices, bIdx) => {
        const targetIdx = lastIdx + bIdx;
        if (targetIdx >= asidePages.length) {
          asidePages.push([]);
          mainPages.push([]);
          bottomPages.push(slices);
        } else {
          bottomPages[targetIdx] = slices;
        }
      });
    } else {
      const bottomResult = paginateColumnSections(
        bottomSections,
        {
          firstPageAvailH: nextPageFullAvail,
          nextPageAvailH: nextPageFullAvail,
        },
        slack
      );
      bottomResult.pages.forEach((slices) => {
        asidePages.push([]);
        mainPages.push([]);
        bottomPages.push(slices);
      });
    }
  }

  // Strip trailing completely empty pages (while always preserving at least Page 1)
  while (
    asidePages.length > 1 &&
    asidePages[asidePages.length - 1].length === 0 &&
    mainPages[mainPages.length - 1].length === 0 &&
    bottomPages[bottomPages.length - 1].length === 0
  ) {
    asidePages.pop();
    mainPages.pop();
    bottomPages.pop();
  }

  const totalPages = asidePages.length;
  return Array.from({ length: totalPages }, (_, pageIndex) => ({
    pageIndex,
    totalPages,
    isFirstPage: pageIndex === 0,
    isLastPage: pageIndex === totalPages - 1,
    aside: asidePages[pageIndex],
    main: mainPages[pageIndex],
    bottom: bottomPages[pageIndex],
  }));
}

/**
 * Splits a long summary into logical paragraphs or sentence groups so even a verbose
 * profile summary can gracefully flow across A4 pages without clipping.
 */
export function splitSummaryParagraphs(raw: string): string[] {
  const clean = (raw || '').trim();
  if (!clean) return [];
  const rawParagraphs = clean
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const result: string[] = [];
  for (const para of rawParagraphs) {
    if (para.length <= 145) {
      result.push(para);
      continue;
    }
    const sentences = para
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sentences.length <= 1) {
      result.push(para);
      continue;
    }
    // Keep very short sentences attached to their neighbor to avoid orphan fragments
    const grouped: string[] = [];
    for (const sentence of sentences) {
      if (grouped.length > 0 && sentence.length < 34) {
        grouped[grouped.length - 1] = `${grouped[grouped.length - 1]} ${sentence}`;
      } else {
        grouped.push(sentence);
      }
    }
    if (grouped.length > 2) {
      const targetGroups = 2;
      const mid = Math.ceil(grouped.length / targetGroups);
      result.push(grouped.slice(0, mid).join(' '));
      result.push(grouped.slice(mid).join(' '));
    } else {
      result.push(...grouped);
    }
  }
  return result.length > 0 ? result : [clean];
}

/**
 * Computes exact vertical overflow height on Page 2 (in canonical px).
 * Returns Infinity if document has != 2 pages.
 */
export function getPageTwoOverflowHeight(
  plans: CVPagePlan[],
  sectionsById: Map<string, MeasuredSectionBlock>
): number {
  if (plans.length !== 2) return Number.POSITIVE_INFINITY;
  const p2 = plans[1];
  const computeSlicesH = (slices: ColumnSectionSlice[]) =>
    slices.reduce((acc, s, idx) => {
      const sec = sectionsById.get(s.id);
      if (!sec) return acc;
      const gap = idx < slices.length - 1 ? sec.gapAfter : 0;
      if (sec.items.length === 0) return acc + sec.totalHeight + gap;
      const headH = s.isContinuation
        ? sec.continuationHeadingHeight
        : sec.headingHeight;
      const tailH = Math.max(0, sec.tailHeight ?? 0);
      const startTop = sec.items[s.startIndex]?.top ?? 0;
      const endBottom = sec.items[s.endIndex - 1]?.bottom ?? startTop;
      return acc + headH + Math.max(0, endBottom - startTop) + tailH + gap;
    }, 0);

  const asideH = computeSlicesH(p2.aside);
  const mainH = computeSlicesH(p2.main);
  const bottomH = computeSlicesH(p2.bottom);
  return Math.max(asideH, mainH, bottomH);
}

/**
 * Returns true if the overflow into Page 2 is small enough that bumping density
 * is likely to keep a crisp single-page CV without awkward empty gaps.
 */
export function hasTinyPageTwoOverflow(
  plans: CVPagePlan[],
  sectionsById: Map<string, MeasuredSectionBlock>,
  thresholdPx = 56
): boolean {
  return getPageTwoOverflowHeight(plans, sectionsById) <= thresholdPx;
}
