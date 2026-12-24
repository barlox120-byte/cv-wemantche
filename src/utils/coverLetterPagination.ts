import type { CoverLetterDocument } from '../types/wemantche.ts';
import { getLetterLayoutConfig, type LetterLayoutMetrics } from '../data/letterheads.ts';
import { stripHtmlToPlainText } from './coverLetterFormatting.ts';

export interface LetterPageSlice {
  pageNumber: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  showSalutation: boolean;
  paragraphs: string[];
  /** Maps each paragraph index to its editable zone key (e.g. 'hook', 'extra:0') when unsplit. */
  paragraphKeys: (string | undefined)[];
  showClosingAndSignature: boolean;
  closingText: string;
  fontSizePx: number;
  lineHeight: number;
  paragraphGapPx: number;
  salutationGapPx: number;
  signatureMarginTopPx: number;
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

export interface TaggedLetterParagraph {
  text: string;
  zoneKey?: string;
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

function collectTaggedBodyParagraphs(letter: CoverLetterDocument): TaggedLetterParagraph[] {
  const sources: { zoneKey: string; raw?: string }[] = [
    { zoneKey: 'hook', raw: letter.content.hook },
    { zoneKey: 'valuePitch', raw: letter.content.valuePitch },
    { zoneKey: 'companyFit', raw: letter.content.companyFit },
    ...(letter.content.extraParagraphs || []).map((raw, idx) => ({
      zoneKey: `extra:${idx}`,
      raw,
    })),
  ];

  const out: TaggedLetterParagraph[] = [];
  for (const src of sources) {
    const plain = stripHtmlToPlainText(src.raw || '');
    const parts = plain
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 1) {
      out.push({ text: parts[0], zoneKey: src.zoneKey });
    } else if (parts.length > 1) {
      // Preserve single-zone mapping on the first block when split across blank lines
      parts.forEach((p, idx) => {
        out.push({ text: p, zoneKey: idx === 0 ? src.zoneKey : undefined });
      });
    }
  }
  return out;
}

/**
 * Estimates the vertical height (in canonical A4 px) of a single paragraph
 * conservatively so text never clips at the bottom of a letterhead frame.
 */
export function estimateParagraphHeightPx(
  text: string,
  metrics: LetterLayoutMetrics,
  indentPx = 0,
  isSerif = false
): number {
  const clean = text.trim();
  if (!clean) return 0;

  // Realistic average glyph advance for DM Sans / Plus Jakarta Sans / Lora in French prose
  // (slightly conservative so text never clips inside letterhead frames)
  const avgCharWidth = metrics.fontSizePx * (isSerif ? 0.495 : 0.472);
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
  indentPx = 0,
  isSerif = false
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
      if (estimateParagraphHeightPx(candidate, metrics, indentPx, isSerif) <= maxHeightPx) {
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
    if (estimateParagraphHeightPx(candidate, metrics, indentPx, isSerif) <= maxHeightPx) {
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
function paginateWithMetrics(
  letter: CoverLetterDocument,
  metrics: LetterLayoutMetrics,
  signatureMarginTopPx: number
): LetterPageSlice[] {
  const isSerif = letter.layoutStyle === 'classique-francais';
  const indentPx = isSerif ? 20 : 0;

  const salutation = stripHtmlToPlainText(letter.content.salutation || 'Madame, Monsieur,').trim();
  const closingText = stripHtmlToPlainText(letter.content.closing || '').trim();
  const rawParagraphs = collectTaggedBodyParagraphs(letter);

  // Account for an extra wrapped object line when object title is long
  const objectChars = (letter.meta.objectLine || '').trim().length;
  const objectReserve = objectChars > 68 ? metrics.objectExtraLineReservePx : 0;
  const salutationHeight =
    estimateParagraphHeightPx(salutation, metrics, 0, isSerif) + metrics.salutationGapPx;

  const closingHeight = closingText
    ? estimateParagraphHeightPx(closingText, metrics, indentPx, isSerif) + metrics.paragraphGapPx
    : 0;
  const totalClosingSignatureHeight =
    closingHeight + metrics.signatureBlockReservePx;

  const page1Budget = Math.max(
    180,
    metrics.page1ContentBudgetPx - objectReserve - salutationHeight
  );
  const contBudget = Math.max(240, metrics.continuationContentBudgetPx);

  interface DraftPage {
    paragraphs: TaggedLetterParagraph[];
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
    const item = queue.shift()!;
    const p = item.text;
    const page = pages[pages.length - 1];
    const gap = page.paragraphs.length > 0 ? metrics.paragraphGapPx : 0;
    const pHeight = estimateParagraphHeightPx(p, metrics, indentPx, isSerif);
    const remaining = page.budget - page.usedHeight - gap;

    if (pHeight <= remaining) {
      page.paragraphs.push(item);
      page.usedHeight += gap + pHeight;
      continue;
    }

    // Try splitting paragraph to make full use of remaining space on this page without big gaps
    const minSplitRoom = metrics.fontSizePx * metrics.lineHeight * 2.0;
    if (remaining >= minSplitRoom) {
      const split = splitParagraphToFit(p, remaining, metrics, indentPx, isSerif);
      if (split) {
        const headH = estimateParagraphHeightPx(split.head, metrics, indentPx, isSerif);
        page.paragraphs.push({ text: split.head, zoneKey: undefined });
        page.usedHeight += gap + headH;
        queue.unshift({ text: split.tail, zoneKey: undefined });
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
      queue.unshift(item);
    } else {
      // Single ultra-tall paragraph on an empty page: force-split or emit directly
      const forcedSplit = splitParagraphToFit(p, page.budget, metrics, indentPx, isSerif);
      if (forcedSplit) {
        const headH = estimateParagraphHeightPx(forcedSplit.head, metrics, indentPx, isSerif);
        page.paragraphs.push({ text: forcedSplit.head, zoneKey: undefined });
        page.usedHeight += headH;
        queue.unshift({ text: forcedSplit.tail, zoneKey: undefined });
        pages.push({
          paragraphs: [],
          usedHeight: 0,
          budget: contBudget,
          hasSalutation: false,
          hasClosing: false,
        });
      } else {
        page.paragraphs.push(item);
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
      const movedItem = lastPage.paragraphs[lastPage.paragraphs.length - 1];
      const movedParagraph = movedItem.text;
      const movedH = estimateParagraphHeightPx(movedParagraph, metrics, indentPx, isSerif);
      const lineH = metrics.fontSizePx * metrics.lineHeight;
      // Avoid leaving a giant hole on the previous page when the last paragraph is tall:
      // split it if it exceeds ~4 lines so most text fills the current page while trailing lines anchor the signature.
      if (movedH > lineH * 4.5) {
        const tailSplitTarget = Math.max(lineH * 2.5, movedH * 0.55);
        const split = splitParagraphToFit(movedParagraph, tailSplitTarget, metrics, indentPx, isSerif);
        if (split) {
          const tailH = estimateParagraphHeightPx(split.tail, metrics, indentPx, isSerif);
          if (tailH + metrics.paragraphGapPx + totalClosingSignatureHeight <= contBudget) {
            lastPage.paragraphs[lastPage.paragraphs.length - 1] = { text: split.head, zoneKey: undefined };
            nextPage.paragraphs.push({ text: split.tail, zoneKey: undefined });
            nextPage.usedHeight = tailH + metrics.paragraphGapPx + totalClosingSignatureHeight;
          }
        }
      }

      // If not split and the paragraph is compact, move it with the closing+signature to prevent an orphan signature page
      if (
        nextPage.paragraphs.length === 0 &&
        movedH <= lastPage.budget * 0.28 &&
        movedH + metrics.paragraphGapPx + totalClosingSignatureHeight <= contBudget
      ) {
        lastPage.paragraphs.pop();
        nextPage.paragraphs.push(movedItem);
        nextPage.usedHeight = movedH + metrics.paragraphGapPx + totalClosingSignatureHeight;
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
    paragraphs: page.paragraphs.map((item) => item.text),
    paragraphKeys: page.paragraphs.map((item) => item.zoneKey),
    showClosingAndSignature: page.hasClosing,
    closingText,
    fontSizePx: metrics.fontSizePx,
    lineHeight: metrics.lineHeight,
    paragraphGapPx: metrics.paragraphGapPx,
    salutationGapPx: metrics.salutationGapPx,
    signatureMarginTopPx,
  }));
}

/**
 * Pure deterministic multi-page A4 cover letter paginator.
 * Works identically in Node.js unit tests and React browser rendering.
 *
 * When a letter barely misses fitting on a single A4 sheet (e.g. a 320–360 word
 * French cover letter spilling just 1–3 lines onto page 2), tries up to two gentle
 * typography tightening passes before splitting cleanly across multiple pages.
 */
export function paginateCoverLetter(letter: CoverLetterDocument): LetterPageSlice[] {
  const config = getLetterLayoutConfig(letter.layoutStyle);
  const prefs = letter.pagePrefs;
  const base: LetterLayoutMetrics = {
    ...config.metrics,
    ...(prefs?.bodyFontSizePx ? { fontSizePx: prefs.bodyFontSizePx } : {}),
    ...(prefs?.lineHeight ? { lineHeight: prefs.lineHeight } : {}),
    ...(prefs?.paragraphGapPx !== undefined ? { paragraphGapPx: prefs.paragraphGapPx } : {}),
    ...(prefs?.blockGapPx !== undefined ? { salutationGapPx: prefs.blockGapPx } : {}),
  };

  const sigMargin = prefs?.blockGapPx !== undefined ? Math.max(18, Math.round(prefs.blockGapPx * 1.8)) : 24;
  const defaultResult = paginateWithMetrics(letter, base, sigMargin);
  if (defaultResult.length <= 1 || prefs?.bodyFontSizePx || prefs?.lineHeight) {
    return defaultResult;
  }

  // Only attempt gentle fit-to-one-page tightening when the letter is close to fitting on 1 page
  const attempts: { metrics: LetterLayoutMetrics; sigGap: number }[] = [
    {
      metrics: {
        ...base,
        lineHeight: Math.max(1.36, Number((base.lineHeight - 0.06).toFixed(2))),
        paragraphGapPx: Math.max(1.5, Number((base.paragraphGapPx - 0.5).toFixed(1))),
        salutationGapPx: Math.max(10, base.salutationGapPx - 2),
        signatureBlockReservePx: Math.max(50, base.signatureBlockReservePx - 4),
      },
      sigGap: 20,
    },
    {
      metrics: {
        ...base,
        fontSizePx: Math.max(8.2, Number((base.fontSizePx - 0.4).toFixed(2))),
        lineHeight: Math.max(1.34, Number((base.lineHeight - 0.1).toFixed(2))),
        paragraphGapPx: Math.max(1, Number((base.paragraphGapPx - 1).toFixed(1))),
        salutationGapPx: Math.max(9, base.salutationGapPx - 3),
        signatureBlockReservePx: Math.max(48, base.signatureBlockReservePx - 6),
      },
      sigGap: 18,
    },
  ];

  for (const attempt of attempts) {
    const fitted = paginateWithMetrics(letter, attempt.metrics, attempt.sigGap);
    if (fitted.length === 1) {
      return fitted;
    }
  }

  return defaultResult;
}
