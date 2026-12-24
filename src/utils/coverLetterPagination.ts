import type { CoverLetterDocument } from '../types/wemantche.ts';
import { getLetterLayoutConfig, type LetterLayoutMetrics } from '../data/letterheads.ts';

export interface LetterPageSlice {
  pageNumber: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  showSalutation: boolean;
  paragraphs: string[];
  showClosingAndSignature: boolean;
  closingText: string;
}

/**
 * Splits a block of text on blank lines (`\n\n`) while preserving single line breaks
 * inside a paragraph when intentionally entered by the user.
 */
export function expandLetterParagraphs(rawBlocks: (string | undefined)[]): string[] {
  const out: string[] = [];
  for (const block of rawBlocks) {
    if (!block) continue;
    const parts = block
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    out.push(...parts);
  }
  return out;
}

/**
 * Collects all body paragraphs from a cover letter (excluding salutation & closing).
 */
export function collectLetterBodyParagraphs(letter: CoverLetterDocument): string[] {
  return expandLetterParagraphs([
    letter.content.hook,
    letter.content.valuePitch,
    letter.content.companyFit,
    ...(letter.content.extraParagraphs || []),
  ]);
}

/**
 * Estimates the vertical height (in canonical A4 px) of a single paragraph
 * conservatively so text never clips at the bottom of a letterhead frame.
 */
export function estimateParagraphHeightPx(
  text: string,
  metrics: LetterLayoutMetrics,
  indentPx = 0
): number {
  const clean = text.trim();
  if (!clean) return 0;

  // Conservative average glyph advance for DM Sans / Plus Jakarta Sans / Lora in French prose
  const avgCharWidth = metrics.fontSizePx * 0.515;
  const lineHeightPx = metrics.fontSizePx * metrics.lineHeight;
  const explicitLines = clean.split('\n');

  let totalLines = 0;
  for (let i = 0; i < explicitLines.length; i++) {
    const line = explicitLines[i].trim();
    if (!line) {
      totalLines += 0.6;
      continue;
    }
    const availableW = Math.max(
      120,
      metrics.textWidthPx - (i === 0 ? indentPx : 0)
    );
    const charsPerLine = Math.max(22, Math.floor(availableW / avgCharWidth));
    // Simulate word-wrap line counting so long words don't underestimate height
    const words = line.split(/\s+/);
    let currentLen = 0;
    let wrapped = 1;
    for (const word of words) {
      const wLen = word.length;
      if (currentLen === 0) {
        if (wLen > charsPerLine) {
          wrapped += Math.floor((wLen - 1) / charsPerLine);
          currentLen = wLen % charsPerLine || charsPerLine;
        } else {
          currentLen = wLen;
        }
      } else if (currentLen + 1 + wLen <= charsPerLine) {
        currentLen += 1 + wLen;
      } else {
        wrapped += 1;
        if (wLen > charsPerLine) {
          wrapped += Math.floor((wLen - 1) / charsPerLine);
          currentLen = wLen % charsPerLine || charsPerLine;
        } else {
          currentLen = wLen;
        }
      }
    }
    totalLines += wrapped;
  }

  return totalLines * lineHeightPx;
}

/**
 * Splits a single long paragraph into sentence chunks (or word chunks if one sentence is massive)
 * so that the leading portion fills available space cleanly without clipping.
 */
function splitParagraphToFit(
  paragraph: string,
  maxHeightPx: number,
  metrics: LetterLayoutMetrics,
  indentPx = 0
): { head: string; tail: string } | null {
  const clean = paragraph.trim();
  if (!clean) return null;

  // Prefer sentence boundaries first
  const sentenceUnits = clean
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentenceUnits.length > 1) {
    let headParts: string[] = [];
    for (let i = 0; i < sentenceUnits.length; i++) {
      const candidate = [...headParts, sentenceUnits[i]].join(' ');
      if (estimateParagraphHeightPx(candidate, metrics, indentPx) <= maxHeightPx) {
        headParts.push(sentenceUnits[i]);
      } else {
        break;
      }
    }
    if (headParts.length > 0 && headParts.length < sentenceUnits.length) {
      return {
        head: headParts.join(' '),
        tail: sentenceUnits.slice(headParts.length).join(' '),
      };
    }
  }

  // Fallback: split cleanly on word boundaries if a single sentence overflows the page
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 6) return null;

  let lo = 1;
  let hi = words.length - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const candidate = words.slice(0, mid).join(' ');
    if (estimateParagraphHeightPx(candidate, metrics, indentPx) <= maxHeightPx) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (best >= 3 && best < words.length - 2) {
    return {
      head: words.slice(0, best).join(' '),
      tail: words.slice(best).join(' '),
    };
  }
  return null;
}

/**
 * Pure deterministic multi-page A4 cover letter paginator.
 * Works identically in Node.js unit tests and React browser rendering.
 */
export function paginateCoverLetter(letter: CoverLetterDocument): LetterPageSlice[] {
  const config = getLetterLayoutConfig(letter.layoutStyle);
  const metrics = config.metrics;
  const indentPx = letter.layoutStyle === 'classique-francais' ? 18 : 0;

  const salutation = (letter.content.salutation || 'Madame, Monsieur,').trim();
  const closingText = (letter.content.closing || '').trim();
  const rawParagraphs = collectLetterBodyParagraphs(letter);

  // Account for an extra wrapped object line when object title is long
  const objectChars = (letter.meta.objectLine || '').trim().length;
  const objectReserve = objectChars > 56 ? metrics.objectExtraLineReservePx : 0;
  const salutationHeight =
    estimateParagraphHeightPx(salutation, metrics, 0) + metrics.paragraphGapPx;

  const closingHeight = closingText
    ? estimateParagraphHeightPx(closingText, metrics, indentPx) + metrics.paragraphGapPx
    : 0;
  const totalClosingSignatureHeight =
    closingHeight + metrics.signatureBlockReservePx;

  const page1Budget = Math.max(
    180,
    metrics.page1ContentBudgetPx - objectReserve - salutationHeight
  );
  const contBudget = Math.max(240, metrics.continuationContentBudgetPx);

  interface DraftPage {
    paragraphs: string[];
    usedHeight: number;
    budget: number;
    hasSalutation: boolean;
    hasClosing: boolean;
  }

  const pages: DraftPage[] = [
    {
      paragraphs: [],
      usedHeight: 0,
      budget: page1Budget,
      hasSalutation: true,
      hasClosing: false,
    },
  ];

  const queue = [...rawParagraphs];
  let safetyCounter = 0;

  while (queue.length > 0 && safetyCounter < 400) {
    safetyCounter += 1;
    const p = queue.shift()!;
    const page = pages[pages.length - 1];
    const gap = page.paragraphs.length > 0 ? metrics.paragraphGapPx : 0;
    const pHeight = estimateParagraphHeightPx(p, metrics, indentPx);
    const remaining = page.budget - page.usedHeight - gap;

    if (pHeight <= remaining) {
      page.paragraphs.push(p);
      page.usedHeight += gap + pHeight;
      continue;
    }

    // Try splitting paragraph to make good use of remaining space on this page
    const minSplitRoom = metrics.fontSizePx * metrics.lineHeight * 2.5;
    if (remaining >= minSplitRoom) {
      const split = splitParagraphToFit(p, remaining, metrics, indentPx);
      if (split) {
        const headH = estimateParagraphHeightPx(split.head, metrics, indentPx);
        page.paragraphs.push(split.head);
        page.usedHeight += gap + headH;
        queue.unshift(split.tail);
        pages.push({
          paragraphs: [],
          usedHeight: 0,
          budget: contBudget,
          hasSalutation: false,
          hasClosing: false,
        });
        continue;
      }
    }

    // Move entire paragraph onto a fresh page (unless current page is still empty)
    if (page.paragraphs.length > 0) {
      pages.push({
        paragraphs: [],
        usedHeight: 0,
        budget: contBudget,
        hasSalutation: false,
        hasClosing: false,
      });
      queue.unshift(p);
    } else {
      // Single ultra-tall paragraph on an empty page: force-split or emit directly
      const forcedSplit = splitParagraphToFit(p, page.budget, metrics, indentPx);
      if (forcedSplit) {
        const headH = estimateParagraphHeightPx(forcedSplit.head, metrics, indentPx);
        page.paragraphs.push(forcedSplit.head);
        page.usedHeight += headH;
        queue.unshift(forcedSplit.tail);
        pages.push({
          paragraphs: [],
          usedHeight: 0,
          budget: contBudget,
          hasSalutation: false,
          hasClosing: false,
        });
      } else {
        page.paragraphs.push(p);
        page.usedHeight += pHeight;
      }
    }
  }

  // Place closing + signature block cleanly
  const lastPage = pages[pages.length - 1];
  const closingGap = lastPage.paragraphs.length > 0 ? metrics.paragraphGapPx : 0;
  const neededForClosing = closingGap + totalClosingSignatureHeight;

  if (lastPage.usedHeight + neededForClosing <= lastPage.budget) {
    lastPage.hasClosing = true;
    lastPage.usedHeight += neededForClosing;
  } else {
    // Avoid an awkward orphan signature-only page when the last paragraph can accompany it
    const nextPage: DraftPage = {
      paragraphs: [],
      usedHeight: 0,
      budget: contBudget,
      hasSalutation: false,
      hasClosing: true,
    };

    if (lastPage.paragraphs.length > 1) {
      const movedParagraph = lastPage.paragraphs[lastPage.paragraphs.length - 1];
      const movedH = estimateParagraphHeightPx(movedParagraph, metrics, indentPx);
      if (movedH + metrics.paragraphGapPx + totalClosingSignatureHeight <= contBudget) {
        lastPage.paragraphs.pop();
        nextPage.paragraphs.push(movedParagraph);
        nextPage.usedHeight = movedH + metrics.paragraphGapPx + totalClosingSignatureHeight;
      } else {
        // Split the last paragraph so the trailing sentences anchor the signature on the final page
        const tailSplitTarget = Math.max(
          metrics.fontSizePx * metrics.lineHeight * 3,
          movedH * 0.55
        );
        const split = splitParagraphToFit(movedParagraph, tailSplitTarget, metrics, indentPx);
        if (split) {
          const tailH = estimateParagraphHeightPx(split.tail, metrics, indentPx);
          if (tailH + metrics.paragraphGapPx + totalClosingSignatureHeight <= contBudget) {
            lastPage.paragraphs[lastPage.paragraphs.length - 1] = split.head;
            nextPage.paragraphs.push(split.tail);
            nextPage.usedHeight = tailH + metrics.paragraphGapPx + totalClosingSignatureHeight;
          }
        }
      }
    }

    pages.push(nextPage);
  }

  const totalPages = pages.length;
  return pages.map((page, idx) => ({
    pageNumber: idx + 1,
    totalPages,
    isFirstPage: idx === 0,
    isLastPage: idx === totalPages - 1,
    showSalutation: page.hasSalutation,
    paragraphs: page.paragraphs,
    showClosingAndSignature: page.hasClosing,
    closingText,
  }));
}
