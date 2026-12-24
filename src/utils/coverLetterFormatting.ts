import type { CSSProperties } from 'react';
import type {
  CoverLetterDocument,
  LetterPagePreferences,
  LetterZoneStyle,
} from '../types/wemantche.ts';

export interface LetterFontOption {
  id: string;
  label: string;
  cssFamily: string;
  docxFont: string;
}

export const LETTER_FONT_OPTIONS: LetterFontOption[] = [
  {
    id: 'dm-sans',
    label: 'DM Sans',
    cssFamily: '"DM Sans", system-ui, sans-serif',
    docxFont: 'Calibri',
  },
  {
    id: 'plus-jakarta',
    label: 'Plus Jakarta',
    cssFamily: '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif',
    docxFont: 'Calibri',
  },
  {
    id: 'lora',
    label: 'Lora',
    cssFamily: '"Lora", Georgia, serif',
    docxFont: 'Georgia',
  },
  {
    id: 'playfair',
    label: 'Playfair',
    cssFamily: '"Playfair Display", "Lora", Georgia, serif',
    docxFont: 'Georgia',
  },
  {
    id: 'cinzel',
    label: 'Cinzel',
    cssFamily: '"Cinzel", "Lora", Georgia, serif',
    docxFont: 'Times New Roman',
  },
  {
    id: 'jetbrains',
    label: 'Mono',
    cssFamily: '"JetBrains Mono", ui-monospace, monospace',
    docxFont: 'Consolas',
  },
];

export const LETTER_TEXT_COLOR_SWATCHES = [
  { label: 'Noir encre', hex: '#0B1F33' },
  { label: 'Anthracite', hex: '#334155' },
  { label: 'Gris ardoise', hex: '#64748B' },
  { label: 'Cobalt Wemantche', hex: '#0B56A4' },
  { label: 'Bleu nuit', hex: '#082A73' },
  { label: 'Cyan océan', hex: '#0284C7' },
  { label: 'Vert émeraude', hex: '#16A34A' },
  { label: 'Vert sapin', hex: '#14532D' },
  { label: 'Or bronze', hex: '#9A740E' },
  { label: 'Terracotta', hex: '#9A3412' },
  { label: 'Rouge carmin', hex: '#DC143C' },
  { label: 'Violet royal', hex: '#6C4CE6' },
];

export const LETTER_HIGHLIGHT_SWATCHES = [
  { label: 'Aucun', hex: '' },
  { label: 'Jaune doux', hex: '#FEF08A' },
  { label: 'Bleu clair', hex: '#DBEAFE' },
  { label: 'Vert menthe', hex: '#DCFCE7' },
  { label: 'Abricot clair', hex: '#FFEDD5' },
  { label: 'Rose poudré', hex: '#FCE7F3' },
  { label: 'Gris perle', hex: '#F1F5F9' },
];

export const LETTER_ZONE_LABELS: Record<string, string> = {
  sender: 'Expéditeur',
  date: 'Lieu & date',
  recipient: 'Destinataire',
  object: 'Objet',
  salutation: 'Formule d’appel',
  hook: 'Paragraphe 1 · Accroche',
  valuePitch: 'Paragraphe 2 · Valeur ajoutée',
  companyFit: 'Paragraphe 3 · Adéquation',
  closing: 'Formule de politesse',
  closingName: 'Nom & titre (bas de page)',
};

export function getZoneLabel(zoneKey: string): string {
  if (LETTER_ZONE_LABELS[zoneKey]) return LETTER_ZONE_LABELS[zoneKey];
  if (zoneKey.startsWith('extra:')) {
    const idx = Number.parseInt(zoneKey.slice(6), 10);
    if (Number.isFinite(idx) && idx >= 0) {
      return `Paragraphe ${idx + 4}`;
    }
  }
  return 'Zone de texte';
}

export function getLetterFontCss(fontId?: string): string | undefined {
  if (!fontId) return undefined;
  const match = LETTER_FONT_OPTIONS.find((f) => f.id === fontId);
  return match?.cssFamily;
}

export function getLetterDocxFont(fontId?: string): string {
  const match = LETTER_FONT_OPTIONS.find((f) => f.id === fontId);
  return match?.docxFont || 'Calibri';
}

export function getMarginPresetPaddingDelta(
  preset?: LetterPagePreferences['marginPreset']
): number {
  if (preset === 'compact') return -8;
  if (preset === 'wide') return 10;
  return 0;
}

const SAFE_HEX_OR_RGB_RE =
  /^(#[0-9a-fA-F]{3,6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)|transparent)$/i;

const SAFE_FONT_SIZE_RE = /^(\d{1,2}(\.\d+)?)(px|pt|em|rem|%)$/i;
const ALLOWED_TAGS = new Set([
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'strike',
  'del',
  'mark',
  'span',
  'font',
  'br',
  'p',
  'div',
  'ul',
  'ol',
  'li',
]);

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtmlText(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Pure allowlist CSS declaration sanitizer for inline style attributes.
 */
function sanitizeInlineStyle(rawStyle: string): string {
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const colon = decl.indexOf(':');
    if (colon <= 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const val = decl.slice(colon + 1).trim();
    if (!val || /url\(|expression\(|javascript:/i.test(val)) continue;

    if (prop === 'color' || prop === 'background-color' || prop === 'background') {
      if (SAFE_HEX_OR_RGB_RE.test(val)) {
        safeParts.push(`${prop === 'background' ? 'background-color' : prop}: ${val}`);
      }
    } else if (prop === 'font-size') {
      if (SAFE_FONT_SIZE_RE.test(val)) {
        safeParts.push(`font-size: ${val}`);
      }
    } else if (prop === 'font-family') {
      const cleaned = val.replace(/["'<>]/g, '').trim();
      const allowedFont = LETTER_FONT_OPTIONS.find(
        (f) =>
          cleaned.toLowerCase().includes(f.label.toLowerCase()) ||
          cleaned.toLowerCase().includes(f.id.toLowerCase())
      );
      if (allowedFont) {
        safeParts.push(`font-family: ${allowedFont.cssFamily}`);
      }
    } else if (prop === 'font-weight') {
      if (/^(normal|bold|bolder|[1-9]00)$/i.test(val)) {
        safeParts.push(`font-weight: ${val}`);
      }
    } else if (prop === 'font-style') {
      if (/^(normal|italic)$/i.test(val)) {
        safeParts.push(`font-style: ${val}`);
      }
    } else if (prop === 'text-decoration' || prop === 'text-decoration-line') {
      if (/^(none|underline|line-through|underline line-through|line-through underline)$/i.test(val)) {
        safeParts.push(`text-decoration: ${val}`);
      }
    } else if (prop === 'text-align') {
      if (/^(left|center|right|justify)$/i.test(val)) {
        safeParts.push(`text-align: ${val}`);
      }
    }
  }
  return safeParts.join('; ');
}

/**
 * Pure, DOM-free allowlist HTML sanitizer for cover letter rich text zones.
 * Safe in both Node.js tests and browsers.
 */
export function sanitizeLetterRichHtml(rawHtml: string): string {
  if (!rawHtml) return '';

  // Remove script/style/iframe/object/svg/math blocks completely with their content
  let cleaned = rawHtml
    .replace(/<\s*(script|style|iframe|object|embed|svg|math|noscript)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Rewrite tags against allowlist
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (full, tagRaw, attrsRaw) => {
    const isClosing = full.startsWith('</');
    const tag = String(tagRaw).toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (isClosing) {
      if (tag === 'br') return '';
      if (tag === 'font') return '</span>';
      return `</${tag}>`;
    }
    if (tag === 'br') return '<br>';

    // Convert legacy <font color="..."> created by browser execCommand into <span style="color:...">
    if (tag === 'font') {
      const colorMatch = String(attrsRaw).match(/\bcolor\s*=\s*["']?([^"'\s>]+)["']?/i);
      const colorVal = colorMatch?.[1]?.trim() || '';
      if (SAFE_HEX_OR_RGB_RE.test(colorVal)) {
        return `<span style="color: ${escapeHtmlAttr(colorVal)}">`;
      }
      return '<span>';
    }

    const styleMatch = String(attrsRaw).match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const rawStyle = styleMatch?.[1] ?? styleMatch?.[2] ?? '';
    const safeStyle = rawStyle ? sanitizeInlineStyle(rawStyle) : '';

    if (safeStyle) {
      return `<${tag} style="${escapeHtmlAttr(safeStyle)}">`;
    }
    return `<${tag}>`;
  });

  return cleaned;
}

/**
 * Converts plain text (preserving newlines) to safe HTML suitable for contentEditable zones.
 */
export function plainTextToRichHtml(text: string): string {
  return escapeHtmlText(text || '').replace(/\r\n/g, '\n').replace(/\n/g, '<br>');
}

/**
 * Strips safe HTML markup back into normalized plain text (preserving paragraph & list breaks).
 * Works cleanly in both Node.js and browsers.
 */
export function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  if (!/[<&]/.test(html)) return html;

  let text = html
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/li\s*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<\/(p|div|ul|ol)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  text = text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface RichTextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  color?: string;
  highlight?: string;
}

/**
 * Parses sanitized inline rich HTML into flat formatted runs for Word (.docx) export.
 */
export function parseRichHtmlToRuns(html: string): RichTextRun[] {
  const safe = sanitizeLetterRichHtml(html || '');
  if (!safe) return [];

  const runs: RichTextRun[] = [];
  const stack: RichTextRun[] = [{ text: '' }];
  const current = () => stack[stack.length - 1];

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const decoded = chunk
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'");
    if (!decoded) return;
    const fmt = current();
    runs.push({
      text: decoded,
      ...(fmt.bold ? { bold: true } : {}),
      ...(fmt.italic ? { italic: true } : {}),
      ...(fmt.underline ? { underline: true } : {}),
      ...(fmt.strikethrough ? { strikethrough: true } : {}),
      ...(fmt.color ? { color: fmt.color } : {}),
      ...(fmt.highlight ? { highlight: fmt.highlight } : {}),
    });
  };

  const tokenRe = /(<\/?[a-zA-Z0-9-]+[^>]*>)|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(safe)) !== null) {
    if (match[2]) {
      pushText(match[2]);
      continue;
    }
    const token = match[1];
    const isClose = token.startsWith('</');
    const tagMatch = token.match(/^<\/?([a-zA-Z0-9-]+)/);
    const tag = tagMatch?.[1]?.toLowerCase() || '';
    if (tag === 'br') {
      pushText('\n');
      continue;
    }
    if (isClose) {
      if (tag === 'p' || tag === 'div' || tag === 'li') {
        pushText('\n');
      }
      if (stack.length > 1) stack.pop();
      continue;
    }

    if (tag === 'li') {
      pushText('- ');
    }
    const next: RichTextRun = { ...current(), text: '' };
    if (tag === 'b' || tag === 'strong') next.bold = true;
    if (tag === 'i' || tag === 'em') next.italic = true;
    if (tag === 'u') next.underline = true;
    if (tag === 's' || tag === 'strike' || tag === 'del') next.strikethrough = true;
    if (tag === 'mark') next.highlight = '#FEF08A';

    const styleMatch = token.match(/\bstyle="([^"]*)"/i);
    if (styleMatch?.[1]) {
      for (const decl of styleMatch[1].split(';')) {
        const idx = decl.indexOf(':');
        if (idx <= 0) continue;
        const prop = decl.slice(0, idx).trim().toLowerCase();
        const val = decl.slice(idx + 1).trim();
        if (prop === 'color' && /^#[0-9a-f]{6}$/i.test(val)) {
          next.color = val.toUpperCase();
        } else if (prop === 'background-color' && /^#[0-9a-f]{6}$/i.test(val)) {
          next.highlight = val.toUpperCase();
        } else if (prop === 'font-weight' && (val === 'bold' || Number(val) >= 600)) {
          next.bold = true;
        } else if (prop === 'font-style' && val === 'italic') {
          next.italic = true;
        } else if (prop === 'text-decoration' && val.includes('underline')) {
          next.underline = true;
        } else if (prop === 'text-decoration' && val.includes('line-through')) {
          next.strikethrough = true;
        }
      }
    }
    stack.push(next);
  }

  return runs;
}

export function transformTextCase(
  text: string,
  mode: 'upper' | 'lower' | 'title'
): string {
  if (mode === 'upper') return text.toLocaleUpperCase('fr-FR');
  if (mode === 'lower') return text.toLocaleLowerCase('fr-FR');
  return text
    .toLocaleLowerCase('fr-FR')
    .replace(/(^|[\s\-’'/(])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase('fr-FR'));
}

export function getZoneStyleCss(style?: LetterZoneStyle): CSSProperties {
  if (!style) return {};
  const css: CSSProperties = {};
  const fontCss = getLetterFontCss(style.fontFamily);
  if (fontCss) css.fontFamily = fontCss;
  if (style.fontSizePx && Number.isFinite(style.fontSizePx)) {
    css.fontSize = `${Math.max(6, Math.min(24, style.fontSizePx))}px`;
  }
  if (style.lineHeight && Number.isFinite(style.lineHeight)) {
    css.lineHeight = Math.max(1.05, Math.min(2.4, style.lineHeight));
  }
  if (style.color) css.color = style.color;
  if (style.backgroundColor) css.backgroundColor = style.backgroundColor;
  if (style.align) css.textAlign = style.align;
  if (style.bold !== undefined) css.fontWeight = style.bold ? 700 : 400;
  if (style.italic !== undefined) css.fontStyle = style.italic ? 'italic' : 'normal';
  const decoParts: string[] = [];
  if (style.underline) decoParts.push('underline');
  if (style.strikethrough) decoParts.push('line-through');
  if (decoParts.length > 0) css.textDecoration = decoParts.join(' ');
  if (style.textTransform) css.textTransform = style.textTransform;
  if (style.indent !== undefined) css.textIndent = style.indent ? '20px' : '0px';
  return css;
}

/**
 * Pure immutable undo/redo history stack for Studio Lettre.
 */
export interface LetterHistoryState {
  past: CoverLetterDocument[];
  present: CoverLetterDocument;
  future: CoverLetterDocument[];
}

const MAX_HISTORY_ENTRIES = 40;

export function createLetterHistory(initial: CoverLetterDocument): LetterHistoryState {
  return { past: [], present: initial, future: [] };
}

export function pushLetterHistory(
  state: LetterHistoryState,
  next: CoverLetterDocument
): LetterHistoryState {
  if (next === state.present) return state;
  const past = [...state.past, state.present];
  if (past.length > MAX_HISTORY_ENTRIES) {
    past.splice(0, past.length - MAX_HISTORY_ENTRIES);
  }
  return { past, present: next, future: [] };
}

export function undoLetterHistory(state: LetterHistoryState): LetterHistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future].slice(0, MAX_HISTORY_ENTRIES),
  };
}

export function redoLetterHistory(state: LetterHistoryState): LetterHistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present].slice(-MAX_HISTORY_ENTRIES),
    present: next,
    future: state.future.slice(1),
  };
}

/**
 * Reads the plain text of a specific cover letter body zone.
 */
export function getLetterZonePlainText(letter: CoverLetterDocument, zoneKey: string): string {
  if (zoneKey === 'object') return letter.meta.objectLine || '';
  if (zoneKey === 'salutation') return letter.content.salutation || '';
  if (zoneKey === 'hook') return letter.content.hook || '';
  if (zoneKey === 'valuePitch') return letter.content.valuePitch || '';
  if (zoneKey === 'companyFit') return letter.content.companyFit || '';
  if (zoneKey === 'closing') return letter.content.closing || '';
  if (zoneKey === 'closingName') return letter.content.signatureName || letter.sender.fullName || '';
  if (zoneKey.startsWith('extra:')) {
    const idx = Number.parseInt(zoneKey.slice(6), 10);
    return letter.content.extraParagraphs?.[idx] || '';
  }
  return '';
}

/**
 * Updates a specific body zone's plain text + optional sanitized rich HTML immutably.
 */
export function updateLetterZoneContent(
  letter: CoverLetterDocument,
  zoneKey: string,
  plainText: string,
  richHtml?: string
): CoverLetterDocument {
  const nextRichZones = { ...(letter.richZones || {}) };
  if (richHtml !== undefined) {
    const safe = sanitizeLetterRichHtml(richHtml);
    if (safe) {
      nextRichZones[zoneKey] = safe;
    } else {
      delete nextRichZones[zoneKey];
    }
  } else {
    delete nextRichZones[zoneKey];
  }

  const base: CoverLetterDocument = {
    ...letter,
    updatedAt: new Date().toISOString(),
    richZones: Object.keys(nextRichZones).length > 0 ? nextRichZones : undefined,
  };

  if (zoneKey === 'object') {
    return { ...base, meta: { ...base.meta, objectLine: plainText } };
  }
  if (zoneKey === 'salutation') {
    return { ...base, content: { ...base.content, salutation: plainText } };
  }
  if (zoneKey === 'hook') {
    return { ...base, content: { ...base.content, hook: plainText } };
  }
  if (zoneKey === 'valuePitch') {
    return { ...base, content: { ...base.content, valuePitch: plainText } };
  }
  if (zoneKey === 'companyFit') {
    return { ...base, content: { ...base.content, companyFit: plainText } };
  }
  if (zoneKey === 'closing') {
    return { ...base, content: { ...base.content, closing: plainText } };
  }
  if (zoneKey === 'closingName') {
    return { ...base, content: { ...base.content, signatureName: plainText } };
  }
  if (zoneKey.startsWith('extra:')) {
    const idx = Number.parseInt(zoneKey.slice(6), 10);
    if (Number.isFinite(idx) && idx >= 0) {
      const nextExtras = [...(base.content.extraParagraphs || [])];
      nextExtras[idx] = plainText;
      return { ...base, content: { ...base.content, extraParagraphs: nextExtras } };
    }
  }
  return base;
}

/**
 * Updates style properties on a single letter zone immutably.
 */
export function updateLetterZoneStyle(
  letter: CoverLetterDocument,
  zoneKey: string,
  patch: Partial<LetterZoneStyle>
): CoverLetterDocument {
  const prevMap = letter.zoneStyles || {};
  const merged: LetterZoneStyle = { ...(prevMap[zoneKey] || {}), ...patch };
  // Drop undefined keys so reset stays clean
  for (const k of Object.keys(merged) as (keyof LetterZoneStyle)[]) {
    if (merged[k] === undefined) delete merged[k];
  }
  const nextMap = { ...prevMap };
  if (Object.keys(merged).length === 0) {
    delete nextMap[zoneKey];
  } else {
    nextMap[zoneKey] = merged;
  }
  return {
    ...letter,
    updatedAt: new Date().toISOString(),
    zoneStyles: Object.keys(nextMap).length > 0 ? nextMap : undefined,
  };
}
