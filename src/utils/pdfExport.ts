import { jsPDF } from 'jspdf';
import { domToCanvas } from 'modern-screenshot';

const A4_CANONICAL_W = 495;
const A4_CANONICAL_H = 700;
const A4_MM_W = 210;
const A4_MM_H = 297;

export function sanitizePdfFilename(rawName: string | undefined | null, fallback: string): string {
  const base = (rawName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  const safeBase = base || fallback;
  return safeBase.toLowerCase().endsWith('.pdf') ? safeBase : `${safeBase}.pdf`;
}

function collectPrintableSheets(containers: Array<HTMLElement | null | undefined>): HTMLElement[] {
  const sheets: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();
  for (const container of containers) {
    if (!container) continue;
    const nodes = container.querySelectorAll<HTMLElement>('[data-cv-sheet="true"]');
    nodes.forEach((node) => {
      if (node.closest('[data-cv-measure-pass="true"]')) return;
      if (seen.has(node)) return;
      seen.add(node);
      sheets.push(node);
    });
  }
  return sheets;
}

interface SavedStyle {
  el: HTMLElement;
  cssText: string;
}

/**
 * Temporarily reveals ancestors hidden via CSS (e.g. `hidden lg:flex` on mobile Editor tab)
 * off-screen so `domToCanvas` can lay out and rasterize the A4 sheets cleanly without flicker.
 */
function ensureVisibleOffscreenForCapture(sheet: HTMLElement): () => void {
  const saved: SavedStyle[] = [];
  let current: HTMLElement | null = sheet;
  while (current && current !== document.body && current !== document.documentElement) {
    const computed = window.getComputedStyle(current);
    if (computed.display === 'none') {
      saved.push({ el: current, cssText: current.style.cssText });
      current.style.setProperty('display', 'block', 'important');
      current.style.setProperty('position', 'fixed', 'important');
      current.style.setProperty('left', '-12000px', 'important');
      current.style.setProperty('top', '0', 'important');
      current.style.setProperty('width', `${A4_CANONICAL_W}px`, 'important');
      current.style.setProperty('visibility', 'visible', 'important');
      current.style.setProperty('pointer-events', 'none', 'important');
      current.style.setProperty('z-index', '-1', 'important');
    }
    current = current.parentElement;
  }
  return () => {
    for (let i = saved.length - 1; i >= 0; i -= 1) {
      saved[i].el.style.cssText = saved[i].cssText;
    }
  };
}

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

async function waitForImagesInSheet(sheet: HTMLElement): Promise<void> {
  const imgs = Array.from(sheet.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              const timer = window.setTimeout(resolve, 2500);
              img.addEventListener(
                'load',
                () => {
                  window.clearTimeout(timer);
                  resolve();
                },
                { once: true }
              );
              img.addEventListener(
                'error',
                () => {
                  window.clearTimeout(timer);
                  resolve();
                },
                { once: true }
              );
            })
    )
  );
}

export interface ExportPdfOptions {
  filename: string;
  scale?: number;
  backgroundColor?: string;
}

/**
 * Directly captures one or more canonical A4 `[data-cv-sheet="true"]` DOM nodes
 * and triggers an immediate `.pdf` file download without opening the browser print dialog.
 */
export async function exportContainersToPdf(
  containers: Array<HTMLElement | null | undefined>,
  options: ExportPdfOptions
): Promise<number> {
  if (typeof document === 'undefined') {
    throw new Error('Export PDF indisponible hors navigateur.');
  }

  const sheets = collectPrintableSheets(containers);
  if (sheets.length === 0) {
    throw new Error('Aucune page A4 prête à télécharger.');
  }

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const scale = options.scale ?? 3;
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  for (let i = 0; i < sheets.length; i += 1) {
    const sheet = sheets[i];
    const restoreVisibility = ensureVisibleOffscreenForCapture(sheet);
    try {
      await waitForImagesInSheet(sheet);
      await nextAnimationFrame();

      const sheetBg =
        options.backgroundColor ||
        sheet.style.backgroundColor ||
        window.getComputedStyle(sheet).backgroundColor ||
        '#FFFFFF';

      const canvas = await domToCanvas(sheet, {
        scale,
        width: A4_CANONICAL_W,
        height: A4_CANONICAL_H,
        backgroundColor: sheetBg === 'rgba(0, 0, 0, 0)' ? '#FFFFFF' : sheetBg,
        style: {
          transform: 'none',
          margin: '0',
        },
        features: {
          removeControlCharacter: true,
        },
        fetch: {
          requestInit: { mode: 'cors' },
        },
      });

      const imgData = canvas.toDataURL('image/png');
      if (i > 0) {
        pdf.addPage('a4', 'portrait');
      }
      pdf.addImage(imgData, 'PNG', 0, 0, A4_MM_W, A4_MM_H, undefined, 'FAST');
    } finally {
      restoreVisibility();
    }
  }

  const filename = sanitizePdfFilename(options.filename, 'document-wemantche');
  pdf.save(filename);
  return sheets.length;
}
