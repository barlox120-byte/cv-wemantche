import React, { useLayoutEffect, useRef, useState } from 'react';
import { CVDocument, CVSectionKey, CVTemplate } from '../../types/wemantche';
import { ALL_CV_SECTIONS } from '../../data/cvTemplates';
import {
  A4_CANONICAL_H,
  A4_CANONICAL_W,
  ColumnSectionSlice,
  CVPagePlan,
  mmToCanonicalPx,
  SAFE_BOTTOM_MARGIN_PX,
  splitSummaryParagraphs,
} from '../../utils/cvPagination';

export {
  A4_CANONICAL_H,
  A4_CANONICAL_W,
  mmToCanonicalPx,
  SAFE_BOTTOM_MARGIN_PX,
  splitSummaryParagraphs,
};
export type { ColumnSectionSlice, CVPagePlan };

export type CVDensityLevel = 0 | 1 | 2 | 3;

export interface TemplateRenderProps {
  doc: CVDocument;
  template: CVTemplate;
  accent: string;
  fontFamily: string;
  initials: string;
  firstName: string;
  lastName: string;
  refs: { name: string; detail: string; meta: string }[];
  activeSections: CVSectionKey[];
  isDense: boolean;
  density: CVDensityLevel;
  cleanPublications: string[];
  cleanAchievements: string[];
  cleanInterests: string[];
  isMeasurePass?: boolean;
  pageSlice?: CVPagePlan;
  renderAvatarImage: (
    imgClass: string,
    fallbackBg: string,
    fallbackFg: string,
    extraStyle?: React.CSSProperties
  ) => React.ReactNode;
}

export function getPageColumnSlices(
  props: TemplateRenderProps,
  col: 'aside' | 'main' | 'bottom',
  defaultOrder: string[]
): ColumnSectionSlice[] {
  if (props.isMeasurePass || !props.pageSlice) {
    return defaultOrder.map((id) => ({
      id,
      startIndex: 0,
      endIndex: Number.MAX_SAFE_INTEGER,
      isContinuation: false,
    }));
  }
  return props.pageSlice[col];
}

export function sliceItemsForPage<T>(
  items: T[],
  slice: ColumnSectionSlice
): T[] {
  if (slice.endIndex >= items.length && slice.startIndex === 0) return items;
  return items.slice(slice.startIndex, slice.endIndex);
}

export function withContinuationTitle(
  baseTitle: string,
  isContinuation: boolean
): string {
  return isContinuation ? `${baseTitle} (suite)` : baseTitle;
}

export function getFontFamily(fontKey: string) {
  switch (fontKey) {
    case 'playfair':
      return '"Playfair Display", "Lora", Georgia, serif';
    case 'lora':
      return '"Lora", Georgia, serif';
    case 'plex':
      return '"JetBrains Mono", ui-monospace, monospace';
    case 'jakarta':
    default:
      return '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif';
  }
}

export function splitNameParts(fullName: string): { first: string; rest: string } {
  const clean = (fullName || 'Nom Prénom').trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return { first: clean, rest: '' };
  return { first: parts[0], rest: parts.slice(1).join(' ') };
}

export function parseLanguagePercent(level: string, index: number): number {
  const numMatch = level.match(/(\d{2,3})\s*%/);
  if (numMatch) {
    const val = Number(numMatch[1]);
    return Math.max(15, Math.min(100, val));
  }
  const low = level.toLowerCase();
  if (
    low.includes('maternel') ||
    low.includes('natif') ||
    low.includes('c2') ||
    low.includes('courant') ||
    low.includes('bilingue')
  ) {
    return 100;
  }
  if (low.includes('c1') || low.includes('avancé')) return 85;
  if (low.includes('b2') || low.includes('professionnel')) return 75;
  if (low.includes('b1') || low.includes('intermédiaire')) return 65;
  if (low.includes('a2') || low.includes('élémentaire')) return 45;
  if (low.includes('a1') || low.includes('notion')) return 30;
  return [100, 75, 65][index % 3];
}

export function parseReferences(
  raw: string
): { name: string; detail: string; meta: string }[] {
  const lines = (raw || '')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line) => {
    const parts = line
      .split(/[·|—]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    return {
      name: parts[0] || line,
      detail: parts[1] || '',
      meta: parts.slice(2).join(' · '),
    };
  });
}

export function splitDescriptionBullets(desc: string): string[] {
  const raw = (desc || '').trim();
  if (!raw) return [];
  const byLines = raw
    .split(/\n+/)
    .map((s) => s.replace(/^[•\-–]\s*/, '').trim())
    .filter(Boolean);
  if (byLines.length > 1) return byLines;
  const sentences = raw
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return sentences;
}

export function hasSectionContent(doc: CVDocument, key: CVSectionKey): boolean {
  switch (key) {
    case 'profile':
      return Boolean(doc.personal?.summary?.trim());
    case 'experiences':
      return Array.isArray(doc.experiences) && doc.experiences.length > 0;
    case 'education':
      return Array.isArray(doc.education) && doc.education.length > 0;
    case 'skills':
      return Array.isArray(doc.skills) && doc.skills.length > 0;
    case 'languages':
      return Array.isArray(doc.languages) && doc.languages.length > 0;
    case 'certifications':
      return Array.isArray(doc.certifications) && doc.certifications.length > 0;
    case 'projects':
      return Array.isArray(doc.projects) && doc.projects.length > 0;
    case 'internships':
      return Array.isArray(doc.internships) && doc.internships.length > 0;
    case 'volunteering':
      return Array.isArray(doc.volunteering) && doc.volunteering.length > 0;
    case 'publications':
      return Array.isArray(doc.publications) && doc.publications.some((p) => Boolean(p?.trim()));
    case 'achievements':
      return Array.isArray(doc.achievements) && doc.achievements.some((a) => Boolean(a?.trim()));
    case 'interests':
      return Array.isArray(doc.interests) && doc.interests.some((i) => Boolean(i?.trim()));
    case 'references':
      return Boolean(doc.references?.trim());
    default:
      return false;
  }
}

export function getOrderedActiveSections(doc: CVDocument): CVSectionKey[] {
  const hidden = new Set(doc.hiddenSections || []);
  const order = Array.isArray(doc.sectionOrder) ? doc.sectionOrder : [];
  const seen = new Set<CVSectionKey>();
  const active: CVSectionKey[] = [];

  for (const key of order) {
    if (!seen.has(key) && !hidden.has(key) && hasSectionContent(doc, key)) {
      seen.add(key);
      active.push(key);
    }
  }
  for (const key of ALL_CV_SECTIONS) {
    if (!seen.has(key) && !hidden.has(key) && hasSectionContent(doc, key)) {
      seen.add(key);
      active.push(key);
    }
  }
  return active;
}

export function filterOrderedKeys(
  ordered: CVSectionKey[],
  allowed: CVSectionKey[]
): CVSectionKey[] {
  const allowedSet = new Set(allowed);
  return ordered.filter((k) => allowedSet.has(k));
}

export function CircularRing({
  percent,
  label,
  strokeColor,
  trackColor,
  textColor,
  labelColor,
  labelTop = true,
}: {
  percent: number;
  label: string;
  strokeColor: string;
  trackColor: string;
  textColor: string;
  labelColor: string;
  labelTop?: boolean;
}) {
  const r = 15;
  const c = 2 * Math.PI * r;
  const offset = c - (percent / 100) * c;

  return (
    <div className="flex flex-col items-center gap-1 text-center">
      {labelTop && (
        <span
          className="text-[8px] font-medium truncate max-w-[54px]"
          style={{ color: labelColor }}
        >
          {label}
        </span>
      )}
      <div className="relative w-10 h-10 flex items-center justify-center">
        <svg viewBox="0 0 38 38" className="w-10 h-10 -rotate-90">
          <circle
            cx="19"
            cy="19"
            r={r}
            fill="none"
            stroke={trackColor}
            strokeWidth="3.2"
          />
          <circle
            cx="19"
            cy="19"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
          />
        </svg>
        <span
          className="absolute text-[7.5px] font-bold font-mono tabular-nums"
          style={{ color: textColor }}
        >
          {percent}%
        </span>
      </div>
      {!labelTop && (
        <span
          className="text-[8px] font-medium truncate max-w-[54px]"
          style={{ color: labelColor }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

/**
 * Génère une matrice QR vectorielle déterministe à partir d'une chaîne (sans requête réseau).
 */
export function DeterministicQrSvg({
  value,
  color = '#111827',
  className = 'w-11 h-11',
}: {
  value: string;
  color?: string;
  className?: string;
}) {
  const size = 21;
  let hash = 2166136261;
  const seed = value || 'https://wemantche.cv';
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinderCell = (r: number, c: number) => {
    const inBox = (br: number, bc: number) =>
      r >= br && r < br + 7 && c >= bc && c < bc + 7;
    return inBox(0, 0) || inBox(0, size - 7) || inBox(size - 7, 0);
  };

  const isFinderOn = (r: number, c: number, br: number, bc: number) => {
    const lr = r - br;
    const lc = c - bc;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  const rects: React.ReactNode[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let on = false;
      if (r < 7 && c < 7) on = isFinderOn(r, c, 0, 0);
      else if (r < 7 && c >= size - 7) on = isFinderOn(r, c, 0, size - 7);
      else if (r >= size - 7 && c < 7) on = isFinderOn(r, c, size - 7, 0);
      else if ((r === 6 || c === 6) && !isFinderCell(r, c)) {
        on = (r + c) % 2 === 0;
      } else {
        const bitHash = (hash ^ Math.imul(r * 31 + c, 2654435761)) >>> 0;
        on = (bitHash & 1) === 1;
      }
      if (on) {
        rects.push(<rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" />);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      fill={color}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rects}
    </svg>
  );
}

/**
 * Feuille A4 individuelle 210×297 mm (échelle canonique 495×700 px).
 * Garantit un rendu millimétré à l'écran et une pagination PDF exacte à l'impression.
 */
export function A4PageSheet({
  pageNumber,
  totalPages,
  isLastSheet,
  density,
  className = '',
  backgroundColor = '#FFFFFF',
  children,
}: {
  pageNumber: number;
  totalPages: number;
  isLastSheet: boolean;
  density: CVDensityLevel;
  className?: string;
  backgroundColor?: string;
  children: React.ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(A4_CANONICAL_W);

  useLayoutEffect(() => {
    const el = outerRef.current;
    if (!el) return;

    const measureWidth = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setContainerWidth((prev) => (Math.abs(prev - w) > 0.25 ? w : prev));
      }
    };

    measureWidth();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measureWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const outerScale = containerWidth / A4_CANONICAL_W;

  return (
    <div
      ref={outerRef}
      data-a4-page={pageNumber}
      data-a4-total={totalPages}
      data-last-sheet={isLastSheet ? 'true' : 'false'}
      className={`a4-print-shell print-only-sheet relative w-full aspect-[210/297] overflow-hidden shadow-sm border border-[#DCE7F0] ${className}`}
      style={{ backgroundColor }}
    >
      <div
        className="a4-canonical-viewport absolute top-0 left-0 overflow-hidden"
        style={
          {
            width: `${A4_CANONICAL_W}px`,
            height: `${A4_CANONICAL_H}px`,
            '--a4-scale': String(outerScale),
          } as React.CSSProperties
        }
      >
        <div
          data-cv-sheet="true"
          data-page-index={pageNumber - 1}
          data-total-pages={totalPages}
          data-density={density}
          className="cv-sheet-root flex flex-col box-border"
          style={{
            width: `${A4_CANONICAL_W}px`,
            height: `${A4_CANONICAL_H}px`,
            backgroundColor,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
