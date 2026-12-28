/**
 * Pure untainted DOM-to-Canvas rasterizer for canonical A4 CV sheets.
 * Walks rendered DOM geometry (getBoundingClientRect, getComputedStyle, Range.getClientRects)
 * and inline vector <svg>s without using <foreignObject>, so WebGL texSubImage2D never hits
 * tainted-canvas SecurityErrors and live document Google Fonts render accurately.
 */

interface Radius4 {
  tl: number;
  tr: number;
  br: number;
  bl: number;
}

function parsePx(val: string | null | undefined, fallback = 0): number {
  if (!val) return fallback;
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : fallback;
}

function parseColorAlpha(color: string): number {
  if (!color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)') return 0;
  const rgbaMatch = color.match(/rgba\(\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*([0-9.]+)\s*\)/i);
  if (rgbaMatch) return parseFloat(rgbaMatch[1]);
  const slashMatch = color.match(/\/\s*([0-9.]+)(%?)\s*\)$/);
  if (slashMatch) {
    const val = parseFloat(slashMatch[1]);
    return slashMatch[2] === '%' ? val / 100 : val;
  }
  return 1;
}

function getCornerRadii(cs: CSSStyleDeclaration, w: number, h: number): Radius4 {
  const maxR = Math.min(w, h) / 2;
  const clampR = (raw: string) => {
    if (!raw) return 0;
    if (raw.endsWith('%')) {
      return Math.min(maxR, (parseFloat(raw) / 100) * Math.min(w, h));
    }
    return Math.min(maxR, parsePx(raw, 0));
  };
  return {
    tl: clampR(cs.borderTopLeftRadius),
    tr: clampR(cs.borderTopRightRadius),
    br: clampR(cs.borderBottomRightRadius),
    bl: clampR(cs.borderBottomLeftRadius),
  };
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: Radius4,
) {
  ctx.beginPath();
  ctx.moveTo(x + r.tl, y);
  ctx.lineTo(x + w - r.tr, y);
  if (r.tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + r.tr);
  else ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - r.br);
  if (r.br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
  else ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + r.bl, y + h);
  if (r.bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - r.bl);
  else ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r.tl);
  if (r.tl > 0) ctx.quadraticCurveTo(x, y, x + r.tl, y);
  else ctx.lineTo(x, y);
  ctx.closePath();
}

function parsePolygonClip(
  clipPath: string,
  x: number,
  y: number,
  w: number,
  h: number,
): Array<[number, number]> | null {
  const match = clipPath.match(/polygon\(([^)]+)\)/i);
  if (!match) return null;
  const pts: Array<[number, number]> = [];
  for (const part of match[1].split(',')) {
    const tokens = part.trim().split(/\s+/);
    if (tokens.length < 2) continue;
    const parseCoord = (tok: string, dim: number, offset: number) => {
      if (tok.endsWith('%')) return offset + (parseFloat(tok) / 100) * dim;
      return offset + parsePx(tok, 0);
    };
    pts.push([parseCoord(tokens[0], w, x), parseCoord(tokens[1], h, y)]);
  }
  return pts.length >= 3 ? pts : null;
}

function splitTopLevelCommas(str: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      out.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = str.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

function drawLinearGradientFill(
  ctx: CanvasRenderingContext2D,
  bgImage: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const match = bgImage.match(/linear-gradient\((.+)\)/i);
  if (!match) return;
  const parts = splitTopLevelCommas(match[1]);
  if (parts.length < 2) return;

  let angleDeg = 180;
  let stopStartIdx = 0;
  const first = parts[0].toLowerCase();
  if (first.endsWith('deg')) {
    angleDeg = parseFloat(first);
    stopStartIdx = 1;
  } else if (first.startsWith('to ')) {
    stopStartIdx = 1;
    if (first.includes('right') && first.includes('bottom')) angleDeg = 135;
    else if (first.includes('left') && first.includes('bottom')) angleDeg = 225;
    else if (first.includes('right') && first.includes('top')) angleDeg = 45;
    else if (first.includes('right')) angleDeg = 90;
    else if (first.includes('left')) angleDeg = 270;
    else if (first.includes('top')) angleDeg = 0;
    else angleDeg = 180;
  }

  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const halfLen =
    (Math.abs(Math.cos(rad)) * w + Math.abs(Math.sin(rad)) * h) / 2;
  const dx = Math.cos(rad) * halfLen;
  const dy = Math.sin(rad) * halfLen;

  const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  const stops = parts.slice(stopStartIdx);
  stops.forEach((rawStop, idx) => {
    const pctMatch = rawStop.match(/([0-9.]+)%\s*$/);
    const color = pctMatch
      ? rawStop.slice(0, pctMatch.index).trim()
      : rawStop.trim();
    const pos = pctMatch
      ? Math.min(1, Math.max(0, parseFloat(pctMatch[1]) / 100))
      : stops.length > 1
        ? idx / (stops.length - 1)
        : 0;
    try {
      grad.addColorStop(pos, color);
    } catch {
      // Ignore unparseable stop
    }
  });
  ctx.fillStyle = grad;
  ctx.fill();
}

function applyTextTransform(text: string, transform: string): string {
  switch (transform) {
    case 'uppercase':
      return text.toUpperCase();
    case 'lowercase':
      return text.toLowerCase();
    case 'capitalize':
      return text.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
    default:
      return text;
  }
}

async function rasterizeInlineSvg(
  svgEl: SVGSVGElement,
  color: string,
  w: number,
  h: number,
): Promise<HTMLImageElement | null> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(Math.max(1, Math.round(w))));
  clone.setAttribute('height', String(Math.max(1, Math.round(h))));
  const existingStyle = clone.getAttribute('style') || '';
  clone.setAttribute('style', `color:${color};overflow:visible;${existingStyle}`);

  const serialized = new XMLSerializer().serializeToString(clone);
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function drawElementBorders(
  ctx: CanvasRenderingContext2D,
  cs: CSSStyleDeclaration,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: Radius4,
) {
  const bt = parsePx(cs.borderTopWidth);
  const br = parsePx(cs.borderRightWidth);
  const bb = parsePx(cs.borderBottomWidth);
  const bl = parsePx(cs.borderLeftWidth);
  if (bt <= 0 && br <= 0 && bb <= 0 && bl <= 0) return;

  const uniformWidth = bt === br && br === bb && bb === bl && bt > 0;
  const uniformColor =
    cs.borderTopColor === cs.borderRightColor &&
    cs.borderRightColor === cs.borderBottomColor &&
    cs.borderBottomColor === cs.borderLeftColor;

  if (uniformWidth && uniformColor && parseColorAlpha(cs.borderTopColor) > 0) {
    ctx.save();
    traceRoundedRect(
      ctx,
      x + bt / 2,
      y + bt / 2,
      Math.max(0, w - bt),
      Math.max(0, h - bt),
      {
        tl: Math.max(0, radii.tl - bt / 2),
        tr: Math.max(0, radii.tr - bt / 2),
        br: Math.max(0, radii.br - bt / 2),
        bl: Math.max(0, radii.bl - bt / 2),
      },
    );
    ctx.strokeStyle = cs.borderTopColor;
    ctx.lineWidth = bt;
    ctx.stroke();
    ctx.restore();
    return;
  }

  const drawSide = (
    width: number,
    color: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ) => {
    if (width <= 0 || parseColorAlpha(color) <= 0) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  };

  drawSide(bt, cs.borderTopColor, x, y + bt / 2, x + w, y + bt / 2);
  drawSide(br, cs.borderRightColor, x + w - br / 2, y, x + w - br / 2, y + h);
  drawSide(bb, cs.borderBottomColor, x, y + h - bb / 2, x + w, y + h - bb / 2);
  drawSide(bl, cs.borderLeftColor, x + bl / 2, y, x + bl / 2, y + h);
}

interface TextLineFragment {
  text: string;
  left: number;
  top: number;
  height: number;
}

function collectTextLines(
  textNode: Text,
  sheetRect: DOMRect,
  textTransform: string,
): TextLineFragment[] {
  const raw = textNode.nodeValue || '';
  if (!raw.trim()) return [];

  const range = document.createRange();
  range.selectNodeContents(textNode);
  const fullRects = range.getClientRects();
  if (fullRects.length === 0) return [];

  if (fullRects.length === 1) {
    const r = fullRects[0];
    if (r.width <= 0 || r.height <= 0) return [];
    const normalized = applyTextTransform(raw.replace(/\s+/g, ' ').trim(), textTransform);
    if (!normalized) return [];
    return [
      {
        text: normalized,
        left: r.left - sheetRect.left,
        top: r.top - sheetRect.top,
        height: r.height,
      },
    ];
  }

  // Multi-line wrapped text: walk word ranges and group by baseline row
  const lines: TextLineFragment[] = [];
  const tokenRegex = /\S+/g;
  let match: RegExpExecArray | null;
  let currentLineTop: number | null = null;
  let currentLeft = 0;
  let currentHeight = 0;
  let currentWords: string[] = [];

  while ((match = tokenRegex.exec(raw)) !== null) {
    range.setStart(textNode, match.index);
    range.setEnd(textNode, match.index + match[0].length);
    const rects = range.getClientRects();
    if (rects.length === 0) continue;
    const r = rects[0];
    const relTop = r.top - sheetRect.top;
    const relLeft = r.left - sheetRect.left;

    if (currentLineTop === null || Math.abs(relTop - currentLineTop) > r.height * 0.45) {
      if (currentWords.length > 0 && currentLineTop !== null) {
        lines.push({
          text: applyTextTransform(currentWords.join(' '), textTransform),
          left: currentLeft,
          top: currentLineTop,
          height: currentHeight,
        });
      }
      currentLineTop = relTop;
      currentLeft = relLeft;
      currentHeight = r.height;
      currentWords = [match[0]];
    } else {
      currentWords.push(match[0]);
      currentLeft = Math.min(currentLeft, relLeft);
      currentHeight = Math.max(currentHeight, r.height);
    }
  }

  if (currentWords.length > 0 && currentLineTop !== null) {
    lines.push({
      text: applyTextTransform(currentWords.join(' '), textTransform),
      left: currentLeft,
      top: currentLineTop,
      height: currentHeight,
    });
  }

  return lines;
}

export async function rasterizeDomElementToCanvas(
  sheetEl: HTMLElement,
  targetW: number,
  targetH: number,
  pageBg = '#FFFFFF',
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with available fonts
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const sheetRect = sheetEl.getBoundingClientRect();
  const baseW = Math.max(sheetRect.width, 1);
  const baseH = Math.max(sheetRect.height, 1);
  const scaleX = targetW / baseW;
  const scaleY = targetH / baseH;

  ctx.fillStyle = pageBg;
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.save();
  ctx.scale(scaleX, scaleY);

  // Pre-rasterize all inline vector <svg> elements in parallel
  const svgCache = new Map<SVGSVGElement, HTMLImageElement | null>();
  const svgs = Array.from(sheetEl.querySelectorAll('svg'));
  await Promise.all(
    svgs.map(async (svgEl) => {
      const rect = svgEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cs = getComputedStyle(svgEl);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const img = await rasterizeInlineSvg(svgEl, cs.color || '#0B1F33', rect.width * scaleX, rect.height * scaleY);
      svgCache.set(svgEl, img);
    }),
  );

  const paintNode = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (!parent) return;
      const cs = getComputedStyle(parent);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const lines = collectTextLines(node as Text, sheetRect, cs.textTransform);
      if (lines.length === 0) return;

      ctx.save();
      ctx.fillStyle = cs.color || '#0B1F33';
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const extCtx = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
      if ('letterSpacing' in extCtx) {
        extCtx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      }

      const isVertical = cs.writingMode?.startsWith('vertical');
      for (const line of lines) {
        if (isVertical) {
          ctx.save();
          ctx.translate(line.left + 4, line.top + line.height / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.textAlign = 'center';
          ctx.fillText(line.text, 0, 0);
          ctx.restore();
        } else {
          ctx.fillText(line.text, line.left, line.top + line.height * 0.52);
        }
      }
      ctx.restore();
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;

    if (el instanceof SVGSVGElement) {
      const img = svgCache.get(el);
      if (!img) return;
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const opacity = parseFloat(cs.opacity || '1');
      if (rect.width <= 0 || rect.height <= 0 || opacity <= 0) return;
      ctx.save();
      ctx.globalAlpha *= opacity;
      ctx.drawImage(
        img,
        rect.left - sheetRect.left,
        rect.top - sheetRect.top,
        rect.width,
        rect.height,
      );
      ctx.restore();
      return;
    }

    if (!(el instanceof HTMLElement)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const opacity = parseFloat(cs.opacity || '1');
    if (opacity <= 0) return;

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    let x = rect.left - sheetRect.left;
    let y = rect.top - sheetRect.top;
    let w = rect.width;
    let h = rect.height;

    ctx.save();
    ctx.globalAlpha *= opacity;

    // Handle 2D CSS transforms (rotations/skews) around element center
    let hasRotation = false;
    if (cs.transform && cs.transform !== 'none') {
      try {
        const m = new DOMMatrix(cs.transform);
        if (Math.abs(m.b) > 0.001 || Math.abs(m.c) > 0.001) {
          hasRotation = true;
          const cx = x + w / 2;
          const cy = y + h / 2;
          const localW = Math.max(el.offsetWidth, 1);
          const localH = Math.max(el.offsetHeight, 1);
          ctx.translate(cx, cy);
          ctx.transform(m.a, m.b, m.c, m.d, 0, 0);
          x = -localW / 2;
          y = -localH / 2;
          w = localW;
          h = localH;
        }
      } catch {
        // Ignore unparseable transform
      }
    }

    const radii = getCornerRadii(cs, w, h);

    // Apply clipPath polygon if specified
    if (cs.clipPath && cs.clipPath !== 'none') {
      const pts = parsePolygonClip(cs.clipPath, x, y, w, h);
      if (pts) {
        ctx.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.clip();
      }
    }

    // Paint background color & gradient
    const bgAlpha = parseColorAlpha(cs.backgroundColor);
    const hasBgGradient = cs.backgroundImage && cs.backgroundImage.includes('linear-gradient');
    if (bgAlpha > 0 || hasBgGradient) {
      traceRoundedRect(ctx, x, y, w, h, radii);
      if (bgAlpha > 0) {
        ctx.fillStyle = cs.backgroundColor;
        ctx.fill();
      }
      if (hasBgGradient) {
        drawLinearGradientFill(ctx, cs.backgroundImage, x, y, w, h);
      }
    }

    // Paint borders
    drawElementBorders(ctx, cs, x, y, w, h, radii);

    // Clip children if overflow hidden
    if (
      cs.overflow === 'hidden' ||
      cs.overflowX === 'hidden' ||
      cs.overflowY === 'hidden'
    ) {
      traceRoundedRect(ctx, x, y, w, h, radii);
      ctx.clip();
    }

    // Paint <img> (data URIs or same-origin images only, keeping canvas untainted)
    if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0) {
      const src = el.currentSrc || el.src || '';
      const isSafe =
        src.startsWith('data:') ||
        src.startsWith('blob:') ||
        src.startsWith(window.location.origin);
      if (isSafe) {
        try {
          const imgRatio = el.naturalWidth / el.naturalHeight;
          const boxRatio = w / h;
          let sx = 0;
          let sy = 0;
          let sw = el.naturalWidth;
          let sh = el.naturalHeight;
          if (imgRatio > boxRatio) {
            sw = el.naturalHeight * boxRatio;
            sx = (el.naturalWidth - sw) / 2;
          } else {
            sh = el.naturalWidth / boxRatio;
            sy = (el.naturalHeight - sh) / 2;
          }
          ctx.drawImage(el, sx, sy, sw, sh, x, y, w, h);
        } catch {
          // Skip tainted image if any
        }
      }
    }

    // If element had a non-trivial rotation matrix, undo transform for child traversal
    // since child getBoundingClientRect() is already in viewport coordinates
    if (hasRotation) {
      ctx.restore();
      for (const child of Array.from(el.childNodes)) {
        paintNode(child);
      }
      return;
    }

    for (const child of Array.from(el.childNodes)) {
      paintNode(child);
    }

    ctx.restore();
  };

  paintNode(sheetEl);
  ctx.restore();
  return canvas;
}
