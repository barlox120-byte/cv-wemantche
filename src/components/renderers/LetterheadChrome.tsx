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
  if (contrastRatio(accentHex, surfaceHex) >= 3.6) return accentHex;
  return relativeLuminance(surfaceHex) > 0.45
    ? mixHex(accentHex, '#0B1F33', 0.5)
    : mixHex(accentHex, '#FFFFFF', 0.45);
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
 * Clean handwritten cursive signature (or crisp printed signature) with no logos.
 */
export function LetterSignatureBlock({
  name,
  role,
  accent,
  cursive,
  align = 'left',
  showRule = false,
  uppercaseName = false,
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
          className="leading-none select-none pb-0.5"
          style={{
            fontFamily: 'var(--font-signature), "Dancing Script", "Playfair Display", cursive',
            fontSize: '23px',
            fontWeight: 600,
            color: accent,
          }}
        >
          {displayName}
        </div>
      )}

      {showRule && (
        <div
          className={`h-[1.2px] w-[112px] mb-1 ${align === 'right' ? 'ml-auto' : ''}`}
          style={{ backgroundColor: mixHex(accent, '#CBD5E1', 0.55) }}
        />
      )}

      <span
        className={`text-[9.2px] font-bold leading-tight ${uppercaseName ? 'uppercase tracking-wide' : ''}`}
        style={{ color: textColor }}
      >
        {displayName}
      </span>
      {role && (
        <span className="text-[7.5px] leading-tight mt-0.5 opacity-75" style={{ color: textColor }}>
          {role}
        </span>
      )}
    </div>
  );
}

/**
 * Faithful miniature vector thumbnail matching each of the 20 CV-aligned cover letter designs.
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
  const highlight = cfg.defaultHighlight || '#F1F5F9';

  const SkeletonLines = ({
    className = '',
    barColor = '#CBD5E1',
  }: {
    className?: string;
    barColor?: string;
  }) => (
    <div className={`flex flex-col gap-[2.5px] ${className}`}>
      <div className="w-[48%] h-[2.5px] rounded-full" style={{ backgroundColor: accent, opacity: 0.9 }} />
      <div className="h-[2px]" />
      <div className="w-full h-[1.8px] rounded-full" style={{ backgroundColor: barColor }} />
      <div className="w-[92%] h-[1.8px] rounded-full" style={{ backgroundColor: barColor }} />
      <div className="w-[86%] h-[1.8px] rounded-full" style={{ backgroundColor: barColor }} />
      <div className="h-[2px]" />
      <div className="w-full h-[1.8px] rounded-full" style={{ backgroundColor: barColor }} />
      <div className="w-[74%] h-[1.8px] rounded-full" style={{ backgroundColor: barColor }} />
    </div>
  );

  // Sidebar layouts matching the 7 sidebar CV templates
  if (cfg.archetype === 'sidebar') {
    const isCobalt = style === 'cobalt-studio';
    const sideBg = isCobalt ? accent : secondary;
    return (
      <div
        className="relative w-full aspect-[210/297] rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs"
        style={{ backgroundColor: cfg.pageBg }}
      >
        <div
          className={`absolute inset-y-0 left-0 w-[33%] ${
            style === 'mathew-gold' ? 'rounded-tr-[14px]' : ''
          } ${style === 'jonathan-navy' ? 'rounded-br-[14px]' : ''}`}
          style={{
            backgroundColor: sideBg,
            backgroundImage:
              style === 'sarah-bordeaux'
                ? 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.06) 0, rgba(255,255,255,0.06) 2px, transparent 2px, transparent 6px)'
                : undefined,
          }}
        >
          <div className="mt-2.5 mx-1.5 w-[55%] h-[2.5px] rounded-full" style={{ backgroundColor: style === 'cobalt-studio' || style === 'jonathan-navy' ? '#FFFFFF' : accent }} />
          <div className="mt-3 mx-1.5 flex flex-col gap-[2px] opacity-45">
            <div className="w-[75%] h-[1.5px] rounded-full bg-current" style={{ color: getReadableOn(sideBg) }} />
            <div className="w-[62%] h-[1.5px] rounded-full bg-current" style={{ color: getReadableOn(sideBg) }} />
          </div>
        </div>

        {/* Special CV accents */}
        {style === 'jonathan-navy' && (
          <div className="absolute top-0 right-0 w-[44%] h-[12%] rounded-bl-[22px]" style={{ backgroundColor: accent }} />
        )}
        {style === 'crimson-tabs' && (
          <div className="absolute left-[31%] top-[22%] flex flex-col gap-[4px]">
            <div className="w-[4px] h-[10px] rounded-r-[2px]" style={{ backgroundColor: accent }} />
            <div className="w-[4px] h-[10px] rounded-r-[2px]" style={{ backgroundColor: accent }} />
          </div>
        )}
        {style === 'mathew-gold' && (
          <div className="absolute left-[33%] top-[10%] right-[12%] h-[2px]" style={{ backgroundColor: accent }} />
        )}
        {style === 'ethan-atelier' && (
          <div className="absolute left-[38%] top-[12%] right-[12%] h-[1px]" style={{ backgroundColor: accent }} />
        )}
        {style === 'sarah-bordeaux' && (
          <div className="absolute inset-[5%] border pointer-events-none" style={{ borderColor: `${accent}66` }} />
        )}
        {style === 'saleh-slate' && (
          <div className="absolute top-0 inset-x-0 h-[14%]" style={{ backgroundColor: '#454545' }} />
        )}

        <SkeletonLines
          className={`absolute left-[40%] right-[9%] ${style === 'saleh-slate' ? 'top-[22%]' : 'top-[19%]'}`}
          barColor={isCobalt ? '#D4D4A6' : '#CBD5E1'}
        />
      </div>
    );
  }

  // Top-band layouts: jon-waves, hanif-amber, anderson-terracotta
  if (cfg.archetype === 'top-band') {
    return (
      <div
        className="relative w-full aspect-[210/297] rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs"
        style={{ backgroundColor: cfg.pageBg }}
      >
        {style === 'jon-waves' && (
          <svg viewBox="0 0 100 141" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
            <rect x="0" y="0" width="100" height="22" fill={secondary} />
            <polygon points="56,0 100,0 100,32" fill={accent} />
            <polygon points="0,122 52,141 0,141" fill={accent} opacity="0.92" />
            <polygon points="34,141 100,129 100,141" fill={highlight} />
          </svg>
        )}
        {style === 'hanif-amber' && (
          <>
            <div className="h-[18%] w-full" style={{ backgroundColor: secondary }} />
            <div className="h-[3px] w-full" style={{ backgroundColor: accent }} />
            <div className="absolute left-[11%] top-[28%] bottom-[12%] w-[1.5px]" style={{ backgroundColor: accent }} />
            <div className="absolute left-[9.2%] top-[30%] w-[5px] h-[5px] rounded-full" style={{ backgroundColor: accent }} />
            <div className="absolute left-[9.2%] top-[48%] w-[5px] h-[5px] rounded-full" style={{ backgroundColor: accent }} />
          </>
        )}
        {style === 'anderson-terracotta' && (
          <>
            <div className="h-[14%] w-full" style={{ backgroundColor: accent }} />
            <div className="h-[5%] w-full" style={{ backgroundColor: secondary }} />
            <div className="absolute left-[10%] top-[25%] bottom-[12%] w-[2px]" style={{ backgroundColor: accent, opacity: 0.45 }} />
          </>
        )}
        <SkeletonLines
          className={`absolute right-[10%] top-[30%] ${
            style === 'hanif-amber' || style === 'anderson-terracotta' ? 'left-[18%]' : 'left-[12%]'
          }`}
        />
      </div>
    );
  }

  // Framed / Bento / Creative layouts
  if (cfg.archetype === 'framed') {
    return (
      <div
        className="relative w-full aspect-[210/297] rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs"
        style={{
          backgroundColor: cfg.pageBg,
          backgroundImage:
            style === 'helene-grid'
              ? 'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)'
              : undefined,
          backgroundSize: style === 'helene-grid' ? '8px 8px' : undefined,
        }}
      >
        {style === 'sam-monochrome' && (
          <>
            <div className="h-[18%] w-full" style={{ backgroundColor: secondary }} />
            <div className="absolute bottom-0 inset-x-0 h-[16%] rounded-t-[26px]" style={{ backgroundColor: accent }} />
          </>
        )}
        {style === 'helene-grid' && (
          <>
            <div className="mx-[10%] mt-[10%] h-[11%] rounded-[2px] -rotate-1 border border-[#1E293B]" style={{ backgroundColor: accent }} />
            <div className="mx-[9%] mt-[6%] h-[62%] rounded-[4px] bg-white border border-[#1E293B]/60" />
          </>
        )}
        {style === 'lime-bento' && (
          <>
            <div className="mx-[8%] mt-[8%] h-[14%] rounded-[5px]" style={{ backgroundColor: highlight }}>
              <div className="w-[8px] h-[8px] rounded-[2px] ml-auto mr-1.5 translate-y-1.5" style={{ backgroundColor: accent }} />
            </div>
            <div className="mx-[8%] mt-[6%] h-[60%] rounded-[5px] bg-white border border-[#E5E7EB]" />
          </>
        )}
        {style === 'confetti-bento' && (
          <>
            <div className="mx-[8%] mt-[8%] h-[14%] rounded-[5px] bg-white border border-[#E2E8F0] shadow-2xs" style={{ borderTop: `2px solid ${accent}` }} />
            <div className="mx-[8%] mt-[5%] h-[58%] rounded-[5px] bg-white border border-[#E2E8F0]" />
            <div className="mx-[18%] mt-[4%] h-[5%] rounded-full" style={{ backgroundColor: highlight, border: `1px solid ${accent}44` }} />
          </>
        )}
        {style === 'periwinkle-dark' && (
          <>
            <div className="absolute top-0 right-0 w-[56%] h-[24%] rounded-bl-[24px]" style={{ backgroundColor: accent }} />
            <div className="absolute inset-x-[9%] top-[16%] bottom-[10%] rounded-[6px] bg-white" />
          </>
        )}
        {style === 'amber-cream' && (
          <>
            <div className="mx-[8%] mt-[8%] h-[15%] rounded-[6px]" style={{ backgroundColor: highlight, border: `1px solid ${accent}40` }} />
            <div className="absolute left-[11%] top-[28%] bottom-[12%] border-l border-dashed" style={{ borderColor: accent }} />
          </>
        )}
        {style === 'henson-sable' && (
          <>
            <div className="mx-[8%] mt-[8%] h-[16%] relative" style={{ backgroundColor: secondary }}>
              <div className="absolute top-1 left-1 w-2 h-2 border-t-2 border-l-2" style={{ borderColor: accent }} />
              <div className="absolute bottom-1 right-1 w-2 h-2 border-b-2 border-r-2" style={{ borderColor: accent }} />
            </div>
            <div className="absolute inset-x-[12%] bottom-[8%] h-[2px]" style={{ backgroundColor: accent }} />
          </>
        )}
        {style === 'baxter-cyan' && (
          <svg viewBox="0 0 100 141" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
            <rect x="0" y="0" width="100" height="8" fill={accent} />
            <polygon points="0,0 44,0 24,20 0,20" fill={secondary} />
            <rect x="0" y="0" width="6" height="141" fill={accent} />
            <rect x="0" y="133" width="100" height="8" fill={secondary} />
          </svg>
        )}

        <SkeletonLines
          className={`absolute ${
            style === 'baxter-cyan'
              ? 'left-[16%] right-[10%] top-[26%]'
              : style === 'helene-grid'
                ? 'left-[16%] right-[16%] top-[34%]'
                : style === 'periwinkle-dark'
                  ? 'left-[16%] right-[16%] top-[26%]'
                  : 'left-[15%] right-[15%] top-[30%]'
          }`}
        />
      </div>
    );
  }

  // Minimal ATS layouts: executive-bandeau, morgan-royal
  return (
    <div
      className="relative w-full aspect-[210/297] rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs"
      style={{ backgroundColor: cfg.pageBg }}
    >
      {style === 'executive-bandeau' ? (
        <>
          <div className="mx-[10%] mt-[10%] h-[13%] rounded-[2px]" style={{ backgroundColor: secondary, borderBottom: `2px solid ${accent}` }} />
          <div className="mx-[10%] mt-[5%] h-[5%] rounded-[1px]" style={{ backgroundColor: secondary }} />
        </>
      ) : (
        <>
          <div className="h-[16%] w-full" style={{ backgroundColor: accent }} />
          <div className="mx-[10%] mt-[6%] h-[6%] rounded-[2px]" style={{ backgroundColor: highlight }} />
        </>
      )}
      <SkeletonLines className="absolute inset-x-[12%] top-[34%]" />
    </div>
  );
}
