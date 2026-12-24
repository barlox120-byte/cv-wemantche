import React from 'react';
import { CoverLetterStyle } from '../../types/wemantche';
import { getLetterLayoutConfig } from '../../data/letterheads';

export function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const a = parseHexRgb(hexA) || [0, 87, 184];
  const b = parseHexRgb(hexB) || [255, 255, 255];
  const r = Math.round(a[0] * (1 - ratioB) + b[0] * ratioB);
  const g = Math.round(a[1] * (1 - ratioB) + b[1] * ratioB);
  const bl = Math.round(a[2] * (1 - ratioB) + b[2] * ratioB);
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

export function getReadableOn(bgHex: string, darkFallback = '#0B1F33'): string {
  return contrastRatio('#FFFFFF', bgHex) >= 3.6 ? '#FFFFFF' : darkFallback;
}

export function getAccentTextOnSurface(accentHex: string, surfaceHex = '#FFFFFF'): string {
  if (contrastRatio(accentHex, surfaceHex) >= 3.8) return accentHex;
  return relativeLuminance(surfaceHex) > 0.45
    ? mixHex(accentHex, '#0B1F33', 0.56)
    : mixHex(accentHex, '#FFFFFF', 0.48);
}

export function getAccentTextOnWhite(accentHex: string): string {
  return getAccentTextOnSurface(accentHex, '#FFFFFF');
}

export function splitTwoToneName(fullName?: string): { first: string; rest: string } {
  const clean = (fullName || 'Prénom Nom').trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return { first: clean, rest: '' };
  return { first: parts[0], rest: parts.slice(1).join(' ') };
}

/**
 * Clean stationery signature block (cursive signature + bold colored name + tracked title).
 * Zero logos, zero stamps, zero emblems.
 */
export function LetterSignatureBlock({
  name,
  role,
  accent,
  cursive,
  align = 'left',
  showRule = false,
  uppercaseName = true,
  textColor = '#0B1F33',
}: {
  name: string;
  role?: string;
  accent: string;
  cursive: boolean;
  align?: 'left' | 'right';
  showRule?: boolean;
  uppercaseName?: boolean;
  textColor?: string;
}) {
  const displayName = (name || 'Nom Prénom').trim();
  const alignClass = align === 'right' ? 'text-right items-end' : 'text-left items-start';

  return (
    <div className={`flex flex-col ${alignClass}`}>
      {cursive && (
        <div
          className="leading-none select-none pb-1"
          style={{
            fontFamily: 'var(--font-signature), "Dancing Script", "Playfair Display", cursive',
            fontSize: '23px',
            fontWeight: 600,
            color: textColor,
          }}
        >
          {displayName}
        </div>
      )}

      {showRule && (
        <div
          className={`h-[1.2px] w-[112px] mb-1.5 ${align === 'right' ? 'ml-auto' : ''}`}
          style={{ backgroundColor: mixHex(accent, '#CBD5E1', 0.45) }}
        />
      )}

      <span
        className={`text-[9.2px] font-extrabold leading-tight ${uppercaseName ? 'uppercase tracking-[0.06em]' : ''}`}
        style={{ color: accent }}
      >
        {displayName}
      </span>
      {role && (
        <span
          className="text-[7px] uppercase tracking-[0.16em] leading-tight mt-0.5 text-[#64748B]"
        >
          {role}
        </span>
      )}
    </div>
  );
}

/**
 * Faithful miniature thumbnail of each of the 20 authentic A4 stationery letterheads.
 * Pure geometry + typography skeletons (no logos, no emblems, no watermarks).
 */
export function LetterheadThumbnail({
  style,
  accentOverride,
}: {
  style: CoverLetterStyle;
  accentOverride?: string;
}) {
  const cfg = getLetterLayoutConfig(style);
  const accent = accentOverride || cfg.defaultPrimary;
  const secondary = cfg.defaultSecondary;
  const stepDark = mixHex(accent, secondary, 0.55);
  const stepDeep = mixHex(accent, '#090D16', 0.42);
  const stepMid = accent;
  const stepLight = mixHex(accent, '#FFFFFF', 0.35);

  const BodySkeleton = ({ top = '31%', widthClass = 'inset-x-[11%]' }: { top?: string; widthClass?: string }) => (
    <div className={`absolute ${widthClass} flex flex-col gap-[3px]`} style={{ top }}>
      <div className="flex items-start justify-between gap-2 pb-[3px]">
        <div className="flex flex-col gap-[2px] w-[42%]">
          <div className="w-[75%] h-[2.4px] rounded-full" style={{ backgroundColor: '#1E293B' }} />
          <div className="w-[52%] h-[1.4px] rounded-full bg-[#94A3B8]" />
          <div className="w-[86%] h-[1.4px] rounded-full bg-[#CBD5E1]" />
        </div>
        <div className="w-[26%] h-[2px] rounded-full mt-[1px]" style={{ backgroundColor: getAccentTextOnWhite(accent) }} />
      </div>

      <div className="w-full h-[1.7px] rounded-full bg-[#CBD5E1]" />
      <div className="w-[95%] h-[1.7px] rounded-full bg-[#CBD5E1]" />
      <div className="w-[88%] h-[1.7px] rounded-full bg-[#CBD5E1]" />
      <div className="h-[2px]" />
      <div className="w-full h-[1.7px] rounded-full bg-[#CBD5E1]" />
      <div className="w-[92%] h-[1.7px] rounded-full bg-[#CBD5E1]" />
      <div className="w-[76%] h-[1.7px] rounded-full bg-[#CBD5E1]" />
      <div className="h-[2px]" />
      <div className="w-[96%] h-[1.7px] rounded-full bg-[#CBD5E1]" />
      <div className="w-[72%] h-[1.7px] rounded-full bg-[#CBD5E1]" />

      {/* Signature stub */}
      <div className="mt-[4px] flex flex-col gap-[1.8px]">
        <div className="w-[34%] h-[3px] rounded-full opacity-55" style={{ backgroundColor: '#334155' }} />
        <div className="w-[28%] h-[2px] rounded-full" style={{ backgroundColor: getAccentTextOnWhite(accent) }} />
      </div>
    </div>
  );

  // FAMILY 1: STEPPED (Reference 1)
  if (cfg.archetype === 'stepped') {
    return (
      <div
        className="relative w-full aspect-[210/297] rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs"
        style={{ backgroundColor: cfg.pageBg }}
      >
        {/* Top stepped bar on left + text name on right */}
        <div className="absolute top-[11%] left-0 w-[33%] h-[4.5%] flex">
          <span className="flex-[3]" style={{ backgroundColor: stepDeep }} />
          <span className="flex-[1.5]" style={{ backgroundColor: stepDark }} />
          <span className="flex-1" style={{ backgroundColor: stepMid }} />
          <span className="flex-[0.7]" style={{ backgroundColor: stepLight }} />
        </div>
        <div className="absolute top-[10.5%] left-[38%] right-[10%] flex flex-col gap-[2px]">
          <div className="w-[72%] h-[3.2px] rounded-full" style={{ backgroundColor: secondary }} />
          <div className="w-[46%] h-[1.6px] rounded-full bg-[#94A3B8]" />
        </div>

        <BodySkeleton top="25%" />

        {/* Bottom 3-col contact dots */}
        <div className="absolute bottom-[10.5%] inset-x-[11%] flex items-center justify-between gap-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-[2px] w-[30%]">
              <span className="w-[4px] h-[4px] rounded-full shrink-0" style={{ backgroundColor: getAccentTextOnWhite(accent) }} />
              <div className="flex-1 h-[1.5px] rounded-full bg-[#CBD5E1]" />
            </div>
          ))}
        </div>

        {/* Bottom full-width stepped bar */}
        <div className="absolute bottom-[4%] left-[11%] right-0 h-[4.2%] flex">
          <span className="flex-[0.7]" style={{ backgroundColor: stepLight }} />
          <span className="flex-1" style={{ backgroundColor: stepMid }} />
          <span className="flex-[1.5]" style={{ backgroundColor: stepDark }} />
          <span className="flex-[3.5]" style={{ backgroundColor: stepDeep }} />
        </div>
      </div>
    );
  }

  // FAMILY 2: DIAGONAL (Reference 2)
  if (cfg.archetype === 'diagonal') {
    return (
      <div
        className="relative w-full aspect-[210/297] rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs"
        style={{ backgroundColor: cfg.pageBg }}
      >
        {/* Top-right diagonal shards */}
        <svg viewBox="0 0 100 141" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <polygon points="62,0 100,0 100,26 84,11" fill={stepDeep} />
          <polygon points="75,0 100,0 100,40" fill={accent} />
          <line x1="70" y1="0" x2="100" y2="30" stroke="#FFFFFF" strokeWidth="1.2" />
          <polygon points="70,18 90,18 100,28 100,32 80,26" fill={secondary} opacity="0.22" />
          {/* Bottom-left diagonal shards */}
          <polygon points="0,115 16,141 0,141" fill={accent} />
          <polygon points="0,126 24,141 0,141" fill={stepDeep} opacity="0.9" />
          <line x1="0" y1="120" x2="20" y2="141" stroke="#FFFFFF" strokeWidth="1.1" />
        </svg>

        {/* Top-left pure typographic header */}
        <div className="absolute top-[11%] left-[10%] w-[52%] flex flex-col gap-[2px]">
          <div className="w-[78%] h-[3.6px] rounded-full" style={{ backgroundColor: secondary }} />
          <div className="w-[50%] h-[1.6px] rounded-full" style={{ backgroundColor: getAccentTextOnWhite(accent) }} />
        </div>

        <BodySkeleton top="26%" widthClass="left-[10%] right-[11%]" />

        {/* Bottom-right stacked contact tabs */}
        <div className="absolute bottom-[7%] right-0 flex flex-col gap-[2.5px] items-end">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-[2px]">
              <div className="w-[22px] h-[1.5px] rounded-full bg-[#CBD5E1]" />
              <div className="w-[9px] h-[5px] rounded-l-[1.5px]" style={{ backgroundColor: stepDeep }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // FAMILY 3: PARALLEL (Reference 3)
  if (cfg.archetype === 'parallel') {
    const ruleColor = getAccentTextOnSurface(accent, cfg.pageBg);
    return (
      <div
        className="relative w-full aspect-[210/297] rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs"
        style={{ backgroundColor: cfg.pageBg }}
      >
        {/* Top-left typographic wordmark */}
        <div className="absolute top-[9%] left-[9%] w-[36%] flex flex-col gap-[2px]">
          <div className="w-[90%] h-[4px] rounded-[1px]" style={{ backgroundColor: ruleColor }} />
          <div className="w-[62%] h-[1.5px] rounded-full bg-[#94A3B8]" />
        </div>

        {/* 4 crisp parallel rules extending to the right edge */}
        <div className="absolute top-[9.5%] left-[48%] right-0 flex flex-col gap-[2.2px]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="w-full h-[1.4px]" style={{ backgroundColor: ruleColor }} />
          ))}
        </div>

        <BodySkeleton top="24%" widthClass="inset-x-[10%]" />

        {/* Bottom hairline divider + 2-column contact footer */}
        <div className="absolute bottom-[13%] inset-x-0 h-[1px]" style={{ backgroundColor: ruleColor }} />
        <div className="absolute bottom-[5.5%] inset-x-[10%] flex items-center justify-between gap-2">
          <div className="flex flex-col gap-[2px] w-[45%]">
            <div className="w-[90%] h-[1.6px] rounded-full bg-[#CBD5E1]" />
            <div className="w-[74%] h-[1.6px] rounded-full bg-[#CBD5E1]" />
          </div>
          <div className="flex flex-col gap-[2px] w-[45%]">
            <div className="w-[82%] h-[1.6px] rounded-full bg-[#CBD5E1]" />
            <div className="w-[65%] h-[1.6px] rounded-full bg-[#CBD5E1]" />
          </div>
        </div>
      </div>
    );
  }

  // FAMILY 4: FRAMED (Executive / ATS classic corporate stationery)
  const barColor = contrastRatio(accent, '#FFFFFF') >= 2.2 ? accent : secondary;
  return (
    <div
      className="relative w-full aspect-[210/297] rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs"
      style={{ backgroundColor: cfg.pageBg }}
    >
      <div className="h-[3.5%] w-full" style={{ backgroundColor: barColor }} />
      {style === 'helene-grid' && (
        <div className="h-[1.8%] w-full" style={{ backgroundColor: accent }} />
      )}

      {/* Clean typographic header + contact line */}
      <div className="px-[10%] pt-[7%] pb-[5%] flex items-end justify-between border-b border-[#E2E8F0]">
        <div className="flex flex-col gap-[2px] w-[55%]">
          <div className="w-[82%] h-[3.8px] rounded-[1px]" style={{ backgroundColor: barColor }} />
          <div className="w-[54%] h-[1.5px] rounded-full bg-[#94A3B8]" />
        </div>
        <div className="flex flex-col items-end gap-[1.8px] w-[35%]">
          <div className="w-full h-[1.4px] rounded-full bg-[#CBD5E1]" />
          <div className="w-[80%] h-[1.4px] rounded-full bg-[#CBD5E1]" />
        </div>
      </div>

      <BodySkeleton top="27%" widthClass="inset-x-[10%]" />

      {/* Bottom double rule footer */}
      <div className="absolute bottom-[5.5%] inset-x-[10%] flex flex-col gap-[2px]">
        <div className="h-[1.5px] w-full" style={{ backgroundColor: barColor }} />
        <div className="flex items-center justify-between pt-[1.5px]">
          <div className="w-[28%] h-[1.4px] rounded-full bg-[#CBD5E1]" />
          <div className="w-[28%] h-[1.4px] rounded-full bg-[#CBD5E1]" />
          <div className="w-[24%] h-[1.4px] rounded-full bg-[#CBD5E1]" />
        </div>
      </div>
    </div>
  );
}
