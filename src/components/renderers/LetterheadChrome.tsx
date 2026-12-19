import React from 'react';
import { Globe, Mail, MapPin, Phone } from 'lucide-react';
import { CoverLetterDocument, CoverLetterStyle } from '../../types/wemantche';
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

export function getAccentTextOnWhite(accentHex: string): string {
  return contrastRatio(accentHex, '#FFFFFF') >= 3.6 ? accentHex : mixHex(accentHex, '#0B1F33', 0.45);
}

export function getInitials(fullName?: string): string {
  const parts = (fullName || 'WM')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'WM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function splitTwoToneName(fullName?: string): { first: string; rest: string } {
  const clean = (fullName || 'Prénom Nom').trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return { first: clean, rest: '' };
  return { first: parts[0], rest: parts.slice(1).join(' ') };
}

/**
 * Geometric monogram emblems matched to each corporate letterhead family.
 */
export function LetterheadEmblem({
  style,
  primary,
  secondary,
  initials,
  size = 28,
}: {
  style: CoverLetterStyle;
  primary: string;
  secondary: string;
  initials: string;
  size?: number;
}) {
  const rawUid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  if (style === 'charcoal-crimson' || style === 'azure-frame') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <polygon
          points="10,4 26,4 33,18 26,32 10,32 3,18"
          stroke={primary}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <polyline
          points="18,10 10.5,18 18,26"
          stroke={primary}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points="24.5,12 18.5,18 24.5,24"
          stroke={primary}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (style === 'apex-sunset') {
    const gradId = `apex-grad-${rawUid}`;
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={mixHex(primary, '#FFB03A', 0.65)} />
            <stop offset="100%" stopColor={primary} />
          </linearGradient>
        </defs>
        <path
          d="M18 3L31 16L22 25L18 21L23 16L18 11L9 20L18 29L20.5 26.5L24.5 30.5L18 35L3 20L18 3Z"
          fill={`url(#${gradId})`}
        />
        <rect
          x="14.5"
          y="16.5"
          width="7"
          height="7"
          transform="rotate(45 18 20)"
          stroke={`url(#${gradId})`}
          strokeWidth="2.5"
        />
      </svg>
    );
  }

  if (style === 'lime-diagonal') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M18 3L32 17L18 31L4 17L18 3ZM18 8.5L9.5 17L18 25.5L26.5 17L18 8.5Z"
          fill={primary}
        />
        <path
          d="M18 13.5L22.5 18L18 22.5L13.5 18L18 13.5Z"
          fill={secondary}
        />
      </svg>
    );
  }

  if (style === 'forest-capsule') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect x="4" y="6" width="18" height="18" stroke={primary} strokeWidth="2.6" />
        <rect x="13" y="13" width="18" height="18" stroke={primary} strokeWidth="2.6" />
        <rect x="13" y="13" width="9" height="11" fill={primary} fillOpacity="0.28" />
      </svg>
    );
  }

  if (style === 'emerald-origami') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <polygon points="18,2 32,10 32,26 18,34 4,26 4,10" fill={primary} />
        <text
          x="18"
          y="22.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {initials.slice(0, 2)}
        </text>
      </svg>
    );
  }

  if (style === 'cyan-ribbon') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M13 6C7.8 6 4 9.7 4 14.5C4 17.5 5.6 19.8 7.5 21.8C8.3 22.7 8.8 23.8 8.8 25V26H17.2V25C17.2 23.8 17.7 22.7 18.5 21.8C20.4 19.8 22 17.5 22 14.5C22 9.7 18.2 6 13 6Z"
          stroke={primary}
          strokeWidth="2.5"
          fill="none"
        />
        <rect x="9.5" y="28" width="7" height="2.4" rx="1.2" fill={primary} />
        <circle cx="26.5" cy="14" r="4.5" stroke={secondary} strokeWidth="2.6" />
        <path
          d="M26.5 6.8V9M26.5 19V21.2M19.5 14H21.7M31.3 14H33.5M21.6 9.1L23.1 10.6M29.9 17.4L31.4 18.9M31.4 9.1L29.9 10.6M23.1 17.4L21.6 18.9"
          stroke={secondary}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // crimson-chevron default mark
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="28" height="28" rx="4" fill={secondary} />
      <polygon points="4,4 18,4 4,18" fill={primary} />
      <text
        x="19"
        y="23"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="12"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {initials.slice(0, 2)}
      </text>
    </svg>
  );
}

/**
 * Full-bleed decorative SVG background frame for every page of the 8 corporate letterheads.
 * Drawn in exact canonical A4 coordinate space (495 × 700).
 */
export function LetterheadBackgroundSvg({
  style,
  primary,
  secondary,
  highlight,
}: {
  style: CoverLetterStyle;
  primary: string;
  secondary: string;
  highlight?: string;
}) {
  const rawUid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  if (style === 'crimson-chevron') {
    return (
      <svg
        viewBox="0 0 495 700"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Top crimson bar beveled at left */}
        <polygon points="48,0 495,0 495,18 32,18" fill={primary} />
        {/* Top-left navy corner wedge + parallel thin diagonal stripe */}
        <polygon points="0,0 32,0 0,32" fill={secondary} />
        <polygon points="36,0 43,0 0,43 0,36" fill={secondary} />
        {/* Bottom-left navy wedge + parallel diagonal stripe */}
        <polygon points="0,670 30,670 0,700" fill={secondary} />
        <polygon points="34,670 41,670 11,700 4,700" fill={secondary} />
        {/* Bottom crimson bar beveled at left */}
        <polygon points="46,670 495,670 495,700 18,700" fill={primary} />
        {/* Subtle crisp inner edge accent */}
        <rect x="0" y="670" width="495" height="2" fill="#FFFFFF" opacity="0.16" />
      </svg>
    );
  }

  if (style === 'charcoal-crimson') {
    return (
      <svg
        viewBox="0 0 495 700"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Dark charcoal top bar sweeping down right margin with smooth inner curve */}
        <path
          d="M0,0 L495,0 L495,296 C479,290 473,278 473,258 L473,54 C473,31 458,20 436,20 L0,20 Z"
          fill={secondary}
        />
        {/* Crimson lower-left vertical tab flowing seamlessly into full-width bottom bar */}
        <path
          d="M0,388 C16,393 22,406 22,424 L22,644 C22,668 38,680 62,680 L495,680 L495,700 L0,700 Z"
          fill={primary}
        />
      </svg>
    );
  }

  if (style === 'azure-frame') {
    const shade = mixHex(primary, '#003F6B', 0.16);
    return (
      <svg
        viewBox="0 0 495 700"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Top azure frame with rounded corner side tabs */}
        <path
          d="M0,0 L495,0 L495,126 C480,122 475,112 475,98 L475,44 C475,26 462,18 444,18 L51,18 C33,18 20,26 20,44 L20,98 C20,112 15,122 0,126 Z"
          fill={primary}
        />
        <rect x="0" y="0" width="495" height="4" fill={shade} opacity="0.28" />
        {/* Bottom azure frame with rounded corner side tabs */}
        <path
          d="M0,566 C15,570 20,580 20,594 L20,656 C20,674 33,682 51,682 L444,682 C462,682 475,674 475,656 L475,594 C475,580 480,570 495,566 L495,700 L0,700 Z"
          fill={primary}
        />
        <rect x="0" y="696" width="495" height="4" fill={shade} opacity="0.28" />
      </svg>
    );
  }

  if (style === 'apex-sunset') {
    const warmStart = highlight ? mixHex(highlight, '#F05B28', 0.35) : mixHex(primary, '#F97316', 0.6);
    const midStop = mixHex(warmStart, primary, 0.5);
    const pillGradId = `wm-apex-pill-${rawUid}`;
    return (
      <svg
        viewBox="0 0 495 700"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={pillGradId} x1="184" y1="654" x2="462" y2="654" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={warmStart} />
            <stop offset="52%" stopColor={midStop} />
            <stop offset="100%" stopColor={primary} />
          </linearGradient>
        </defs>
        {/* Top-right vertical thin amber bar */}
        <rect x="444" y="0" width="2.2" height="72" fill={warmStart} />
        {/* Deep navy rounded pill anchored left */}
        <path
          d="M0,630 L204,630 C219,630 230,641 230,655 C230,669 219,680 204,680 L0,680 Z"
          fill={secondary}
        />
        {/* Coral-to-magenta overlapping rounded capsule right */}
        <rect
          x="182"
          y="640"
          width="280"
          height="30"
          rx="15"
          fill={`url(#${pillGradId})`}
        />
        {/* White pin medallion inside left end of coral capsule */}
        <circle cx="197" cy="655" r="14" fill="#FFFFFF" />
      </svg>
    );
  }

  if (style === 'lime-diagonal') {
    const hatchLinesTop: React.ReactNode[] = [];
    for (let i = 0; i < 8; i++) {
      const x = 148 + i * 9;
      hatchLinesTop.push(
        <polygon
          key={`t-${i}`}
          points={`${x},16 ${x + 4},16 ${x + 17},34 ${x + 13},34`}
          fill={i < 4 ? '#CBD5E1' : primary}
        />
      );
    }
    const hatchLinesBottom: React.ReactNode[] = [];
    for (let i = 0; i < 8; i++) {
      const x = 186 + i * 10;
      hatchLinesBottom.push(
        <polygon
          key={`b-${i}`}
          points={`${x},682 ${x + 4.5},682 ${x + 16},664 ${x + 11.5},664`}
          fill={i < 5 ? primary : '#94A3B8'}
        />
      );
    }

    return (
      <svg
        viewBox="0 0 495 700"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Dark charcoal top bar */}
        <polygon points="0,0 416,0 428,16 0,16" fill={secondary} />
        {/* Top diagonal hatch stripes */}
        {hatchLinesTop}
        {/* Lime right ribbon intersecting charcoal trapezoid */}
        <polygon points="222,16 495,16 495,34 235,34" fill={primary} />
        {/* Bold charcoal angled trapezoid on upper right */}
        <polygon points="266,0 388,0 415,50 296,50" fill={secondary} />
        {/* Secondary lime overlay strip crossing the trapezoid */}
        <polygon points="342,16 495,16 495,34 352,34" fill={primary} />
        {/* Bottom lime solid angled bar */}
        <polygon points="0,664 196,664 182,682 0,682" fill={primary} />
        {/* Bottom diagonal hatch stripes */}
        {hatchLinesBottom}
      </svg>
    );
  }

  if (style === 'forest-capsule') {
    return (
      <svg
        viewBox="0 0 495 700"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Leaf-green horizontal right strip behind capsule */}
        <rect x="190" y="34" width="305" height="30" fill={primary} />
        {/* Left diagonal notch connecting top-left corner */}
        <polygon points="0,12 18,22 0,34" fill={secondary} />
        <polygon points="0,78 16,66 0,58" fill={secondary} />
        {/* Protruding dark forest-green rounded capsule */}
        <path
          d="M0,20 L166,20 C186,20 202,35 202,52 C202,69 186,84 166,84 L0,84 Z"
          fill={secondary}
        />
        {/* Crisp white seam on far left for depth */}
        <polygon points="0,20 0,84 4,84 4,20" fill={primary} opacity="0.22" />
        {/* Bottom split bar: leaf-green left, dark forest angled right */}
        <polygon points="0,670 342,670 330,684 0,684" fill={primary} />
        <polygon points="349,670 495,670 495,684 337,684" fill={secondary} />
      </svg>
    );
  }

  if (style === 'emerald-origami') {
    const lightGreen = mixHex(primary, '#FFFFFF', 0.42);
    const softGrey = highlight || '#E2E8F0';
    const dotsId = `wm-em-dots-${rawUid}`;
    const dotGradId = `wm-em-grad-${rawUid}`;
    const maskId = `wm-em-mask-${rawUid}`;
    return (
      <svg
        viewBox="0 0 495 700"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern id={dotsId} x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="1.45" fill="#CBD5E1" opacity="0.55" />
          </pattern>
          <radialGradient id={dotGradId} cx="0.72" cy="0.16" r="0.35">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <mask id={maskId}>
            <rect x="190" y="0" width="305" height="250" fill={`url(#${dotGradId})`} />
          </mask>
        </defs>
        {/* Subtle halftone dot texture fading behind top-right */}
        <rect
          x="190"
          y="0"
          width="305"
          height="250"
          fill={`url(#${dotsId})`}
          mask={`url(#${maskId})`}
        />
        {/* Top-right layered polygonal origami ribbons */}
        <polygon points="205,0 286,0 250,14 218,14" fill={lightGreen} opacity="0.5" />
        <polygon points="365,0 495,0 495,112 448,68" fill={softGrey} />
        <polygon points="256,0 380,0 456,82 292,38" fill={lightGreen} />
        <polygon points="376,0 495,0 495,62 465,86 432,68" fill={primary} />
        <polygon points="384,0 390,0 468,84 462,88" fill="#FFFFFF" />

        {/* Bottom-left inverted layered polygonal origami ribbons */}
        <polygon points="0,606 54,654 0,700" fill={softGrey} />
        <polygon points="244,700 495,646 495,700" fill={softGrey} opacity="0.88" />
        <polygon points="48,636 226,700 116,700 22,652" fill={lightGreen} />
        <polygon points="0,644 34,636 112,700 0,700" fill={primary} />
        <polygon points="30,634 37,634 118,700 110,700" fill="#FFFFFF" />
        <polygon points="222,690 264,690 278,700 212,700" fill={lightGreen} opacity="0.5" />
      </svg>
    );
  }

  // cyan-ribbon
  const cyanDark = mixHex(primary, secondary, 0.35);
  return (
    <svg
      viewBox="0 0 495 700"
      className="absolute inset-0 w-full h-full pointer-events-none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {/* Slim navy full-width top bar */}
      <rect x="0" y="20" width="495" height="11" fill={secondary} />
      <rect x="0" y="34" width="495" height="2" fill={secondary} opacity="0.7" />
      {/* Top-left folded 3D cyan + navy Z-ribbon */}
      <polygon points="0,24 58,24 44,44 0,44" fill={cyanDark} opacity="0.18" />
      <polygon points="0,34 38,34 62,56 26,56" fill={secondary} />
      <polygon points="0,26 42,26 56,42 14,42" fill={primary} />
      {/* Diagonal ascending navy ribbon */}
      <polygon points="44,56 76,12 96,12 64,56" fill={secondary} />
      {/* White crisp fold slit */}
      <polygon points="62,56 94,12 100,12 68,56" fill="#FFFFFF" />
      {/* Diagonal ascending cyan ribbon folding behind top bar */}
      <polygon points="68,56 98,12 122,12 90,56" fill={primary} />
      <polygon points="98,12 122,12 142,20 112,20" fill={mixHex(primary, '#FFFFFF', 0.22)} />
      {/* Left cyan return bar */}
      <rect x="0" y="28" width="26" height="8" fill={primary} />

      {/* Bottom full-width navy footer bar */}
      <rect x="0" y="636" width="495" height="40" fill={secondary} />
      {/* Bottom-right folded 3D cyan + navy Z-ribbon */}
      <polygon points="326,636 356,614 398,614 368,636" fill={mixHex(primary, '#FFFFFF', 0.16)} />
      <polygon points="434,676 495,676 495,654 444,654" fill={primary} />
      <polygon points="402,692 468,692 495,670 434,670" fill={secondary} />
      {/* White separator behind crossing ribbons */}
      <polygon points="354,614 398,614 444,696 400,696" fill="#FFFFFF" />
      {/* Bright cyan diagonal front ribbon */}
      <polygon points="356,614 388,614 432,696 400,696" fill={primary} />
      {/* Dark navy diagonal parallel ribbon */}
      <polygon points="396,614 426,614 470,696 438,696" fill={secondary} />
      {/* Sharp inner shadow strip */}
      <polygon points="438,696 470,696 495,674 468,674" fill={mixHex(secondary, '#000000', 0.2)} />
    </svg>
  );
}

/**
 * Authentic handwritten cursive signature (or clean printed signature).
 */
export function LetterSignatureBlock({
  name,
  role,
  accent,
  cursive,
  align = 'left',
  showRule = false,
  showSignatureLabel = false,
  fromPrefix,
  uppercaseName = false,
}: {
  name: string;
  role?: string;
  accent: string;
  cursive: boolean;
  align?: 'left' | 'right';
  showRule?: boolean;
  showSignatureLabel?: boolean;
  fromPrefix?: string;
  uppercaseName?: boolean;
}) {
  const displayName = (name || 'Nom Prénom').trim();
  const alignClass = align === 'right' ? 'text-right items-end' : 'text-left items-start';

  return (
    <div className={`flex flex-col ${alignClass}`}>
      {fromPrefix && (
        <span className="text-[8.5px] italic text-[#475569] leading-none mb-0.5">
          {fromPrefix}
        </span>
      )}
      {fromPrefix && (
        <span
          className="text-[9.5px] font-extrabold uppercase tracking-wide leading-tight"
          style={{ color: accent }}
        >
          {displayName}
        </span>
      )}
      {fromPrefix && role && (
        <span className="text-[7.5px] text-[#64748B] leading-tight mb-2">
          {role}
        </span>
      )}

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
          className={`h-[1px] w-[112px] bg-[#94A3B8] mb-1 ${align === 'right' ? 'ml-auto' : ''}`}
        />
      )}

      {showSignatureLabel && (
        <span className="text-[7px] uppercase tracking-[0.14em] text-[#64748B] font-semibold">
          Signature
        </span>
      )}

      {!fromPrefix && !showSignatureLabel && (
        <>
          <span
            className={`text-[9.2px] font-bold leading-tight text-[#0B1F33] ${
              uppercaseName ? 'uppercase tracking-wide' : ''
            }`}
            style={uppercaseName ? { color: accent } : undefined}
          >
            {displayName}
          </span>
          {role && (
            <span className="text-[7.5px] text-[#64748B] leading-tight mt-0.5">
              {role}
            </span>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Contact items helper for consistent icon + text strips in letterhead footers.
 */
export function LetterheadContactsRow({
  sender,
  style,
  primary,
  secondary,
}: {
  sender: CoverLetterDocument['sender'];
  style: CoverLetterStyle;
  primary: string;
  secondary: string;
}) {
  const phone = sender.phone?.trim() || '—';
  const email = sender.email?.trim() || sender.linkedin?.trim() || '—';
  const location = sender.location?.trim() || '—';
  const web = sender.linkedin?.trim();

  if (style === 'charcoal-crimson' || style === 'azure-frame') {
    const midBg = style === 'azure-frame' ? '#262629' : secondary;
    return (
      <div className="w-full px-10 flex items-center justify-center gap-6 text-[7.3px] text-[#334155]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-[18px] h-[18px] rounded-[3px] shrink-0 flex items-center justify-center text-white"
            style={{ backgroundColor: primary }}
          >
            <Phone size={9.5} strokeWidth={2.4} />
          </span>
          <span className="truncate font-medium">{phone}</span>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-[18px] h-[18px] rounded-[3px] shrink-0 flex items-center justify-center text-white"
            style={{ backgroundColor: midBg }}
          >
            <Mail size={9.5} strokeWidth={2.4} />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="truncate font-medium">{email}</div>
            {web && web !== email && (
              <div className="truncate text-[6.8px] text-[#64748B]">{web}</div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-[18px] h-[18px] rounded-[3px] shrink-0 flex items-center justify-center text-white"
            style={{ backgroundColor: primary }}
          >
            <MapPin size={9.5} strokeWidth={2.4} />
          </span>
          <span className="truncate font-medium">{location}</span>
        </div>
      </div>
    );
  }

  if (style === 'apex-sunset') {
    const iconColor = mixHex(primary, '#FFB03A', 0.45);
    return (
      <div className="relative w-full h-[50px] flex items-center text-[7px]">
        {/* Left navy block contacts */}
        <div className="w-[178px] pl-6 pr-2 space-y-[3px] text-white leading-tight z-10">
          <div className="flex items-center gap-1.5 truncate">
            <Phone size={7.5} style={{ color: iconColor }} className="shrink-0" />
            <span className="truncate">{phone}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Mail size={7.5} style={{ color: iconColor }} className="shrink-0" />
            <span className="truncate">{email}</span>
          </div>
          {web && (
            <div className="flex items-center gap-1.5 truncate">
              <Globe size={7.5} style={{ color: iconColor }} className="shrink-0" />
              <span className="truncate">{web}</span>
            </div>
          )}
        </div>
        {/* Pin badge seated inside white circle at x=197 */}
        <div
          className="absolute left-[183px] top-[11px] w-[28px] h-[28px] flex items-center justify-center z-10"
          style={{ color: iconColor }}
        >
          <MapPin size={13} strokeWidth={2.4} />
        </div>
        {/* Right coral capsule address text */}
        <div className="pl-[42px] pr-10 text-white text-[7.3px] font-medium truncate z-10 max-w-[268px]">
          {location}
        </div>
      </div>
    );
  }

  if (style === 'cyan-ribbon') {
    const ringBg = primary;
    const navyText = getReadableOn(secondary);
    return (
      <div
        className="w-full h-[40px] pl-6 pr-[145px] flex items-center justify-between gap-2 text-[6.8px]"
        style={{ color: navyText }}
      >
        <div className="relative flex flex-col justify-center min-w-0">
          <span
            className="absolute -top-[21px] left-1/2 -translate-x-1/2 w-[20px] h-[20px] rounded-full border-[2px] border-white flex items-center justify-center"
            style={{ backgroundColor: ringBg, color: secondary }}
          >
            <Phone size={8.5} strokeWidth={2.4} />
          </span>
          <span className="truncate font-medium pt-1">{phone}</span>
        </div>

        <div className="relative flex flex-col justify-center min-w-0">
          <span
            className="absolute -top-[21px] left-1/2 -translate-x-1/2 w-[20px] h-[20px] rounded-full border-[2px] border-white flex items-center justify-center"
            style={{ backgroundColor: ringBg, color: secondary }}
          >
            <Globe size={8.5} strokeWidth={2.4} />
          </span>
          <span className="truncate font-medium pt-1">{email}</span>
        </div>

        <div className="relative flex flex-col justify-center min-w-0 max-w-[115px]">
          <span
            className="absolute -top-[21px] left-1/2 -translate-x-1/2 w-[20px] h-[20px] rounded-full border-[2px] border-white flex items-center justify-center"
            style={{ backgroundColor: ringBg, color: secondary }}
          >
            <MapPin size={8.5} strokeWidth={2.4} />
          </span>
          <span className="truncate font-medium pt-1">{location}</span>
        </div>
      </div>
    );
  }

  // crimson-chevron subtle clean footer line
  return (
    <div className="w-full px-10 flex items-center justify-between text-[7.2px] text-[#475569] gap-4">
      <span className="truncate">{[phone, email].filter((v) => v !== '—').join('  ·  ')}</span>
      <span className="truncate">{location !== '—' ? location : ''}</span>
    </div>
  );
}

/**
 * Right-aligned stacked contact block paired opposite the signature for
 * lime-diagonal, forest-capsule, and emerald-origami letterheads.
 */
export function LetterheadSideContacts({
  sender,
  style,
  primary,
}: {
  sender: CoverLetterDocument['sender'];
  style: CoverLetterStyle;
  primary: string;
}) {
  const items: { icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; text: string }[] = [];
  if (sender.phone?.trim()) items.push({ icon: Phone, text: sender.phone.trim() });
  if (style !== 'forest-capsule' && (sender.email?.trim() || sender.linkedin?.trim())) {
    items.push({ icon: style === 'emerald-origami' ? Globe : Mail, text: (sender.email || sender.linkedin || '').trim() });
  }
  if (sender.location?.trim()) items.push({ icon: MapPin, text: sender.location.trim() });

  if (items.length === 0) return null;

  return (
    <div className="flex flex-col items-end gap-1.5 text-[7.3px] text-[#334155]">
      {items.map((item, idx) => {
        const Icon = item.icon;
        const badgeClass =
          style === 'lime-diagonal'
            ? 'w-[17px] h-[17px] rounded-[3px] text-white'
            : style === 'forest-capsule'
              ? 'w-[17px] h-[17px] rounded-full border bg-white'
              : 'w-[17px] h-[17px] rounded-full text-white';
        const badgeStyle: React.CSSProperties =
          style === 'forest-capsule'
            ? { borderColor: primary, color: primary }
            : { backgroundColor: primary };

        return (
          <div key={idx} className="flex items-center gap-2 max-w-[205px]">
            <span className="truncate text-right font-medium">{item.text}</span>
            <span
              className={`${badgeClass} shrink-0 flex items-center justify-center`}
              style={badgeStyle}
            >
              <Icon size={8.5} strokeWidth={2.3} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Miniature faithful vector thumbnail card for the CoverLetterView template picker.
 */
export function LetterheadThumbnail({
  style,
  accentOverride,
}: {
  style: CoverLetterStyle;
  accentOverride?: string;
}) {
  const cfg = getLetterLayoutConfig(style);
  const primary = accentOverride || cfg.defaultPrimary;
  const secondary = cfg.defaultSecondary;

  if (cfg.group === 'letterhead') {
    return (
      <div className="relative w-full aspect-[210/297] bg-white rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs">
        <LetterheadBackgroundSvg
          style={style}
          primary={primary}
          secondary={secondary}
          highlight={cfg.defaultHighlight}
        />
        {/* Tiny skeleton lines simulating real stationery proportions */}
        <div
          className={`absolute inset-x-0 flex flex-col gap-[3px] px-[14%] ${
            style === 'forest-capsule' || style === 'cyan-ribbon'
              ? 'top-[24%]'
              : style === 'charcoal-crimson' || style === 'azure-frame'
                ? 'top-[20%]'
                : 'top-[22%]'
          }`}
        >
          <div className="w-[42%] h-[3px] rounded-full" style={{ backgroundColor: primary, opacity: 0.85 }} />
          <div className="w-[28%] h-[2px] rounded-full bg-slate-300" />
          <div className="h-[4px]" />
          <div className="w-full h-[2px] rounded-full bg-slate-200" />
          <div className="w-[94%] h-[2px] rounded-full bg-slate-200" />
          <div className="w-[88%] h-[2px] rounded-full bg-slate-200" />
          <div className="h-[3px]" />
          <div className="w-full h-[2px] rounded-full bg-slate-200" />
          <div className="w-[91%] h-[2px] rounded-full bg-slate-200" />
          <div className="w-[70%] h-[2px] rounded-full bg-slate-200" />
          <div className="h-[4px]" />
          <div
            className={`w-[30%] h-[2.5px] rounded-full ${
              style === 'charcoal-crimson' || style === 'azure-frame' ? 'ml-auto' : ''
            }`}
            style={{ backgroundColor: primary, opacity: 0.5 }}
          />
        </div>
      </div>
    );
  }

  // Classic / CV-matched miniature thumbnails
  return (
    <div className="relative w-full aspect-[210/297] bg-white rounded-[4px] overflow-hidden border border-[#DCE7F0] shadow-xs">
      {style === 'assorti-cv' && (
        <>
          <div className="h-[18%] w-full" style={{ backgroundColor: secondary }} />
          <div className="h-[2px] w-full" style={{ backgroundColor: primary }} />
        </>
      )}
      {style === 'editorial-bicolonne' && (
        <div className="absolute inset-y-0 left-0 w-[30%]" style={{ backgroundColor: secondary }}>
          <div className="mt-3 mx-1.5 w-[50%] h-[2.5px] rounded-full" style={{ backgroundColor: primary }} />
        </div>
      )}
      {style === 'executif-epure' && (
        <div className="mx-[10%] mt-[14%] pb-[4%] border-b-2" style={{ borderColor: primary }} />
      )}
      {style === 'classique-francais' && (
        <div className="mx-[12%] mt-[12%] flex justify-between">
          <div className="w-[34%] h-[4px] rounded-full bg-slate-400" />
          <div className="w-[34%] h-[4px] rounded-full bg-slate-200 mt-2" />
        </div>
      )}
      <div
        className={`absolute flex flex-col gap-[3px] ${
          style === 'editorial-bicolonne' ? 'left-[38%] right-[10%] top-[16%]' : 'inset-x-[12%] top-[28%]'
        }`}
      >
        <div className="w-[45%] h-[3px] rounded-full bg-slate-400" />
        <div className="h-[3px]" />
        <div className="w-full h-[2px] rounded-full bg-slate-200" />
        <div className="w-[95%] h-[2px] rounded-full bg-slate-200" />
        <div className="w-[88%] h-[2px] rounded-full bg-slate-200" />
        <div className="h-[2px]" />
        <div className="w-full h-[2px] rounded-full bg-slate-200" />
        <div className="w-[82%] h-[2px] rounded-full bg-slate-200" />
      </div>
    </div>
  );
}
