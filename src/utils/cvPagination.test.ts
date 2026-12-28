import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  A4_CANONICAL_H,
  A4_CANONICAL_W,
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  buildMultiPageCVPlan,
  canonicalPxToMm,
  hasTinyPageTwoOverflow,
  MeasuredSectionBlock,
  mmToCanonicalPx,
  paginateColumnSections,
  splitSummaryParagraphs,
} from './cvPagination';

function makeListSection(
  id: string,
  itemHeights: number[],
  headingHeight = 24,
  gapAfter = 10,
  itemGap = 8
): MeasuredSectionBlock {
  let y = 0;
  const items = itemHeights.map((h) => {
    const span = { top: y, bottom: y + h };
    y += h + itemGap;
    return span;
  });
  const itemsHeight = items.length > 0 ? items[items.length - 1].bottom : 0;
  return {
    id,
    headingHeight,
    continuationHeadingHeight: headingHeight,
    gapAfter,
    totalHeight: headingHeight + itemsHeight,
    items,
  };
}

describe('Millimeter <-> Canonical A4 Geometry', () => {
  it('maintains exact 210:297 A4 millimeter proportions', () => {
    assert.equal(A4_CANONICAL_W, 495);
    assert.equal(A4_CANONICAL_H, 700);
    const widthMm = canonicalPxToMm(A4_CANONICAL_W);
    const heightMm = canonicalPxToMm(A4_CANONICAL_H);
    assert.equal(widthMm, A4_WIDTH_MM);
    assert.ok(Math.abs(heightMm - A4_HEIGHT_MM) < 0.05);
    assert.ok(Math.abs(mmToCanonicalPx(10) - 23.57) < 0.05);
  });
});

describe('paginateColumnSections', () => {
  it('keeps content on 1 page when everything fits within budget', () => {
    const sections = [
      makeListSection('profile', [40]),
      makeListSection('experiences', [60, 60, 60]),
      makeListSection('education', [45, 45]),
    ];

    const result = paginateColumnSections(sections, {
      firstPageAvailH: 560,
      nextPageAvailH: 630,
    });

    assert.equal(result.pages.length, 1);
    assert.deepEqual(
      result.pages[0].map((s) => ({
        id: s.id,
        start: s.startIndex,
        end: s.endIndex,
        cont: s.isContinuation,
      })),
      [
        { id: 'profile', start: 0, end: 1, cont: false },
        { id: 'experiences', start: 0, end: 3, cont: false },
        { id: 'education', start: 0, end: 2, cont: false },
      ]
    );
  });

  it('splits extensive experience entries cleanly across Page 1 and Page 2 with (suite) continuation', () => {
    const expSection = makeListSection('experiences', [85, 85, 85, 85, 85, 85], 24, 12, 10);
    const result = paginateColumnSections([expSection], {
      firstPageAvailH: 300,
      nextPageAvailH: 620,
    });

    assert.equal(result.pages.length, 2);
    // Page 1 budget = 300px: heading 24 + item0 (85) + gap(10) + item1 (85) + gap(10) + item2? 24 + 85+10+85+10+85 = 299px <= 300!
    assert.equal(result.pages[0][0].startIndex, 0);
    assert.equal(result.pages[0][0].endIndex, 3);
    assert.equal(result.pages[0][0].isContinuation, false);

    assert.equal(result.pages[1][0].startIndex, 3);
    assert.equal(result.pages[1][0].endIndex, 6);
    assert.equal(result.pages[1][0].isContinuation, true);
  });

  it('expands to 3 pages when user data exceeds 2 full A4 pages', () => {
    const sections = [
      makeListSection('experiences', Array(10).fill(95), 24, 12, 10),
      makeListSection('projects', Array(5).fill(90), 24, 12, 10),
    ];

    const result = paginateColumnSections(sections, {
      firstPageAvailH: 450,
      nextPageAvailH: 600,
    });

    assert.ok(result.pages.length >= 3, `Expected >= 3 pages, got ${result.pages.length}`);
    // Verify every single item is accounted for with zero gaps or drops
    const expItems = result.pages
      .flat()
      .filter((s) => s.id === 'experiences')
      .reduce((sum, s) => sum + (s.endIndex - s.startIndex), 0);
    const projItems = result.pages
      .flat()
      .filter((s) => s.id === 'projects')
      .reduce((sum, s) => sum + (s.endIndex - s.startIndex), 0);
    assert.equal(expItems, 10);
    assert.equal(projItems, 5);
  });

  it('prevents orphan section headings at the bottom of Page 1', () => {
    // Remaining after profile+exp = 40px, next heading is 24px and first item is 50px (74px > 40px)
    const sections = [
      makeListSection('experiences', [100, 100], 24, 12, 10), // 24 + 210 + 12 = 246px
      makeListSection('projects', [50, 50], 24, 10, 8),
    ];

    const result = paginateColumnSections(sections, {
      firstPageAvailH: 290, // Leaves 44px after experiences -> not enough for heading(24) + item(50)
      nextPageAvailH: 620,
    });

    assert.equal(result.pages.length, 2);
    assert.equal(result.pages[0].length, 1);
    assert.equal(result.pages[0][0].id, 'experiences');
    assert.equal(result.pages[1][0].id, 'projects');
    assert.equal(result.pages[1][0].isContinuation, false);
  });

  it('handles 2-column grid row bounds accurately without splitting mid-row unless heights differ', () => {
    const skillGrid: MeasuredSectionBlock = {
      id: 'skills',
      headingHeight: 22,
      continuationHeadingHeight: 22,
      gapAfter: 10,
      totalHeight: 22 + 54,
      items: [
        { top: 0, bottom: 24 },
        { top: 0, bottom: 24 },
        { top: 30, bottom: 54 },
        { top: 30, bottom: 54 },
      ],
    };

    const result = paginateColumnSections([skillGrid], {
      firstPageAvailH: 50, // fits heading (22) + row 0 (24) = 46px, not row 1 (22 + 54 = 76px)
      nextPageAvailH: 600,
    });

    assert.equal(result.pages.length, 2);
    assert.deepEqual(result.pages[0][0], {
      id: 'skills',
      startIndex: 0,
      endIndex: 2,
      isContinuation: false,
    });
    assert.deepEqual(result.pages[1][0], {
      id: 'skills',
      startIndex: 2,
      endIndex: 4,
      isContinuation: true,
    });
  });

  it('accounts for section tailHeight (bottom padding/borders below last item)', () => {
    const paddedSection: MeasuredSectionBlock = {
      id: 'certifications',
      headingHeight: 20,
      continuationHeadingHeight: 20,
      tailHeight: 12,
      gapAfter: 8,
      totalHeight: 20 + 90 + 12,
      items: [
        { top: 0, bottom: 40 },
        { top: 50, bottom: 90 },
      ],
    };

    // Budget = 115px: item 0 (20 + 40 + 12 = 72 <= 115), item 0+1 (20 + 90 + 12 = 122 > 115 -> must split!)
    const result = paginateColumnSections(
      [paddedSection],
      { firstPageAvailH: 115, nextPageAvailH: 400 },
      0
    );

    assert.equal(result.pages.length, 2);
    assert.equal(result.pages[0][0].endIndex, 1);
    assert.equal(result.pages[1][0].startIndex, 1);
  });
});

describe('buildMultiPageCVPlan', () => {
  it('coordinates independent aside, main, and trailing bottom columns across multiple pages', () => {
    const asideSections = [makeListSection('education', [60, 60], 22, 10, 8)]; // fits Page 1
    const mainSections = [
      makeListSection('experiences', [90, 90, 90, 90, 90], 24, 12, 10),
    ]; // overflows to Page 2
    const bottomSections = [makeListSection('projects', [70, 70], 24, 10, 8)];

    const plans = buildMultiPageCVPlan({
      asideSections,
      asideBudget: { firstPageAvailH: 400, nextPageAvailH: 630 },
      mainSections,
      mainBudget: { firstPageAvailH: 320, nextPageAvailH: 620 },
      bottomSections,
    });

    assert.equal(plans.length, 2);
    assert.equal(plans[0].isFirstPage, true);
    assert.equal(plans[0].isLastPage, false);
    assert.equal(plans[1].isFirstPage, false);
    assert.equal(plans[1].isLastPage, true);
    assert.equal(plans[1].aside.length, 0);
    assert.equal(plans[1].main.length, 1);
    assert.equal(plans[1].bottom.length, 1);
  });

  it('detects tiny Page 2 overflow accurately for density optimization', () => {
    const sections = [makeListSection('experiences', [100, 100, 30], 24, 8, 8)];
    const map = new Map(sections.map((s) => [s.id, s]));
    const plans = buildMultiPageCVPlan({
      asideSections: [],
      asideBudget: { firstPageAvailH: 500, nextPageAvailH: 600 },
      mainSections: sections,
      mainBudget: { firstPageAvailH: 250, nextPageAvailH: 600 },
    });

    assert.equal(plans.length, 2);
    assert.equal(hasTinyPageTwoOverflow(plans, map, 70), true);
    assert.equal(hasTinyPageTwoOverflow(plans, map, 40), false);
  });
});

describe('splitSummaryParagraphs', () => {
  it('preserves short summaries as single item and splits long verbose summaries cleanly', () => {
    assert.deepEqual(splitSummaryParagraphs('Courte synthèse.'), ['Courte synthèse.']);
    const longText =
      'Première phrase importante sur mon parcours de directeur technique. Deuxième phrase détaillant les résultats chiffrés obtenus. Troisième phrase sur le management d équipes distribuées en Europe et en Afrique. Quatrième phrase sur les architectures cloud à haute disponibilité et la réduction des coûts.';
    const split = splitSummaryParagraphs(longText);
    assert.equal(split.length, 2);
  });
});
