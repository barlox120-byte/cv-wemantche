import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Pencil, Play, Quote } from 'lucide-react';
import {
  PortfolioAmbientEffect,
  PortfolioAnimationType,
  PortfolioAwardItem,
  PortfolioCustomData,
  PortfolioData,
  PortfolioEasing,
  PortfolioFaqItem,
  PortfolioHoverEffect,
  PortfolioPricingItem,
  PortfolioSection,
  PortfolioSectionBlock,
  PortfolioSectionVisualStyle,
} from '../../types/wemantche';
import { safeExternalUrl } from '../../utils/portfolioHelpers';
import {
  CountUpMetric,
  PortfolioMarqueeRibbon,
  SplitBlurText,
  SpotlightCard,
} from './reactBits';

import { InlineEditableText } from './InlineEditableText';

interface DynamicSectionsBlockProps {
  sections: PortfolioSection[];
  data: PortfolioData;
  editMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
  onUpdateSectionField?: (sectionId: string, field: 'title' | 'subtitle' | 'body', value: string) => void;
  onUpdateSectionDataField?: (sectionId: string, patch: Record<string, unknown>) => void;
  onUpdateSectionItemField?: (sectionId: string, itemIndex: number, patch: Record<string, unknown>) => void;
  onUpdateFreeBlock?: (sectionId: string, blockIndex: number, patch: Partial<PortfolioSectionBlock>) => void;
  onRemoveFreeBlock?: (sectionId: string, blockIndex: number) => void;
  containerClassName?: string;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(raw: unknown): string | undefined {
  return typeof raw === 'string' && HEX_RE.test(raw.trim()) ? raw.trim() : undefined;
}

function safeMediaSrc(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/') || trimmed.startsWith('/images/')) {
    return trimmed;
  }
  return safeExternalUrl(trimmed) || '';
}

function safeLinkHref(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('#') && /^#[a-zA-Z0-9_-]+$/.test(trimmed)) return trimmed;
  return safeExternalUrl(trimmed) || '';
}

function toSafeVideoEmbedUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return `https://www.youtube-nocookie.com/embed/${v}`;
      const match = u.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{6,20})/);
      if (match) return `https://www.youtube-nocookie.com/embed/${match[1]}`;
    }
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = u.pathname.match(/\/(?:video\/)?(\d{5,15})/);
      if (match) return `https://player.vimeo.com/video/${match[1]}`;
    }
    if (host === 'loom.com') {
      const match = u.pathname.match(/^\/(?:share|embed)\/([a-zA-Z0-9]{12,48})/);
      if (match) return `https://www.loom.com/embed/${match[1]}`;
    }
  } catch {
    return '';
  }
  return '';
}

function easingToCss(easing?: PortfolioEasing): string {
  switch (easing) {
    case 'spring':
      return 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    case 'cubic-smooth':
      return 'cubic-bezier(0.22, 1, 0.36, 1)';
    case 'ease-out':
      return 'ease-out';
    case 'ease':
    default:
      return 'ease';
  }
}

export function hoverClass(hover?: PortfolioHoverEffect): string {
  switch (hover) {
    case 'lift':
      return 'pf-hover-lift';
    case 'glow':
      return 'pf-hover-glow';
    case 'scale':
      return 'pf-hover-scale';
    case 'tilt':
      return 'pf-hover-tilt';
    case 'border-accent':
      return 'pf-hover-border-accent';
    case 'shine':
      return 'pf-hover-shine';
    default:
      return '';
  }
}

export function entranceClass(entrance?: PortfolioAnimationType): string {
  if (!entrance || entrance === 'none') return '';
  return `pf-anim-${entrance}`;
}

export function getRevealStyle(
  entrance: PortfolioAnimationType | undefined,
  visible: boolean,
  durationMs: number,
  delayMs: number,
  easing?: PortfolioEasing
): React.CSSProperties {
  if (!entrance || entrance === 'none' || entrance === 'float' || entrance === 'pulse-glow') {
    return {};
  }
  if (!visible) return {};
  return {
    animationDuration: `${durationMs}ms`,
    animationDelay: `${delayMs}ms`,
    animationTimingFunction: easingToCss(easing),
  };
}

export function resolveSectionFrame(
  section: PortfolioSection,
  data: PortfolioData,
  fallbackContainer: string,
  defaultBg?: string,
  defaultPaddingY?: string
) {
  const anim = section.animation || {};
  const vs = section.visualStyle || {};
  const globalMotion = data.motion;

  const entrance = anim.entrance ?? globalMotion?.defaultEntrance ?? 'none';
  const hover = anim.hover ?? globalMotion?.defaultHover ?? 'none';
  const ambient = anim.ambient ?? 'none';
  const durationMs = Math.max(150, Math.min(2000, Number(anim.durationMs ?? 600)));
  const delayMs = Math.max(0, Math.min(1500, Number(anim.delayMs ?? 0)));
  const once = anim.once ?? true;

  const cardHover = hoverClass(hover);
  const cardRadius = radiusFromStyle(vs.radius);
  const colsCls = gridColsClass(vs.columns);

  const customVars: Record<string, string> = {};
  const accentOverride = safeHex(vs.accentColor);
  const bgOverride = safeHex(vs.backgroundColor);
  const textOverride = safeHex(vs.textColor);
  if (accentOverride) customVars['--pf-accent'] = accentOverride;
  if (textOverride) customVars['--pf-text'] = textOverride;
  if (typeof vs.bodySizePx === 'number' && vs.bodySizePx >= 11 && vs.bodySizePx <= 32) {
    customVars['fontSize'] = `${vs.bodySizePx}px`;
  } else if (vs.fontScale) {
    const scaleMap: Record<string, string> = {
      sm: '13px',
      md: '15px',
      lg: '17px',
      xl: '19px',
      '2xl': '22px',
    };
    if (scaleMap[vs.fontScale]) customVars['fontSize'] = scaleMap[vs.fontScale];
  }
  const headingScaleClass =
    vs.headingScale === 'sm'
      ? 'text-xl sm:text-2xl'
      : vs.headingScale === 'lg'
        ? 'text-3xl sm:text-4xl'
        : vs.headingScale === 'xl'
          ? 'text-3xl sm:text-5xl'
          : 'text-2xl sm:text-3xl';

  let sectionBg: string | undefined = bgOverride ?? defaultBg;
  let sectionBgImage: string | undefined;
  let sectionBgClass = '';
  if (!bgOverride && vs.background && vs.background !== 'none') {
    sectionBg = undefined;
    switch (vs.background) {
      case 'surface':
        sectionBg = 'var(--pf-surface)';
        break;
      case 'accent-soft':
        sectionBgImage =
          'linear-gradient(180deg, color-mix(in srgb, var(--pf-accent) 9%, transparent), transparent)';
        break;
      case 'gradient': {
        const from = safeHex(vs.gradientFrom) || 'var(--pf-surface)';
        const to =
          safeHex(vs.gradientTo) || 'color-mix(in srgb, var(--pf-accent) 16%, var(--pf-bg))';
        const angle = Math.max(0, Math.min(360, Number(vs.gradientAngle ?? 135)));
        sectionBgImage = `linear-gradient(${angle}deg, ${from}, ${to})`;
        break;
      }
      case 'aurora':
        sectionBgImage =
          'radial-gradient(ellipse at 20% 20%, color-mix(in srgb, var(--pf-accent) 18%, transparent), transparent 55%), radial-gradient(ellipse at 80% 80%, color-mix(in srgb, var(--pf-accent) 12%, transparent), transparent 50%)';
        break;
      case 'dots':
        sectionBgClass = 'pf-bg-dots';
        break;
      case 'grid':
        sectionBgClass = 'pf-bg-grid';
        break;
      case 'glass':
        sectionBg = 'color-mix(in srgb, var(--pf-surface) 72%, transparent)';
        break;
      case 'dark-contrast':
        sectionBg = '#0F172A';
        customVars['--pf-text'] = textOverride || '#F8FAFC';
        customVars['--pf-muted'] = '#94A3B8';
        customVars['--pf-surface'] = '#1E293B';
        customVars['--pf-border'] = '#334155';
        break;
      case 'spotlight':
        sectionBgImage =
          'radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--pf-accent) 18%, transparent), transparent 65%)';
        break;
      default:
        sectionBg = defaultBg;
        break;
    }
  }

  const py = paddingClass(vs.paddingY) || defaultPaddingY || 'var(--pf-section-py)';
  const innerWidth = maxWidthClass(vs.maxWidth, fallbackContainer);
  const dividerStyle =
    vs.divider === 'none'
      ? 'none'
      : vs.divider === 'double'
        ? '3px double var(--pf-border)'
        : '1px solid var(--pf-border)';

  return {
    anim,
    vs,
    headingScaleClass,
    entrance,
    hover,
    ambient,
    durationMs,
    delayMs,
    once,
    cardHover,
    cardRadius,
    colsCls,
    customVars,
    sectionBg,
    sectionBgImage,
    sectionBgClass,
    textOverride,
    py,
    innerWidth,
    dividerStyle,
  };
}

function radiusFromStyle(radius?: PortfolioSectionVisualStyle['radius']): string {
  switch (radius) {
    case 'none':
      return '0px';
    case 'sm':
      return '8px';
    case 'md':
      return '14px';
    case 'lg':
      return '22px';
    case 'pill':
      return '28px';
    default:
      return 'var(--pf-radius)';
  }
}

function paddingClass(p?: PortfolioSectionVisualStyle['paddingY']): string | undefined {
  switch (p) {
    case 'compact':
      return '2.5rem';
    case 'normal':
      return '4.5rem';
    case 'spacious':
      return '6.5rem';
    case 'hero':
      return '8rem';
    default:
      return undefined;
  }
}

function maxWidthClass(mw?: PortfolioSectionVisualStyle['maxWidth'], fallback?: string): string {
  switch (mw) {
    case 'narrow':
      return 'max-w-3xl mx-auto px-5 sm:px-8';
    case 'normal':
      return 'max-w-5xl mx-auto px-5 sm:px-8';
    case 'wide':
      return 'max-w-7xl mx-auto px-5 sm:px-8';
    case 'full':
      return 'w-full px-5 sm:px-10';
    default:
      return fallback || 'max-w-6xl mx-auto px-5 sm:px-8';
  }
}

function gridColsClass(cols?: number): string {
  switch (cols) {
    case 1:
      return 'grid-cols-1';
    case 2:
      return 'grid-cols-1 sm:grid-cols-2';
    case 4:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
    case 3:
    default:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  }
}

export function PortfolioAmbientLayer({ effect }: { effect?: PortfolioAmbientEffect }) {
  if (!effect || effect === 'none') return null;

  if (effect === 'glow-orbs') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="pf-ambient-orbs absolute -top-24 -left-20 h-72 w-72 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: 'var(--pf-accent)' }}
        />
        <div
          className="pf-ambient-orbs absolute -bottom-24 -right-16 h-80 w-80 rounded-full blur-3xl opacity-15"
          style={{ backgroundColor: 'var(--pf-accent)', animationDelay: '-6s' }}
        />
      </div>
    );
  }
  if (effect === 'subtle-grid') {
    return (
      <div
        className="pointer-events-none absolute inset-0 pf-bg-grid opacity-[0.06]"
        style={{ color: 'var(--pf-text)' }}
        aria-hidden="true"
      />
    );
  }
  if (effect === 'floating-dots') {
    return (
      <div
        className="pointer-events-none absolute inset-0 pf-bg-dots opacity-[0.12]"
        style={{ color: 'var(--pf-accent)' }}
        aria-hidden="true"
      />
    );
  }
  if (effect === 'gradient-wave') {
    return (
      <div
        className="pointer-events-none absolute inset-0 pf-ambient-wave opacity-15"
        style={{
          backgroundImage: 'linear-gradient(120deg, var(--pf-accent), transparent 45%, var(--pf-accent))',
        }}
        aria-hidden="true"
      />
    );
  }
  if (effect === 'scan-line') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="pf-ambient-scan w-full h-16 opacity-10"
          style={{
            background: 'linear-gradient(to bottom, transparent, var(--pf-accent), transparent)',
          }}
        />
      </div>
    );
  }
  return null;
}

export function useScrollReveal(enabled: boolean, once: boolean): [React.RefObject<HTMLElement | null>, boolean] {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(!enabled);

  useEffect(() => {
    if (!enabled) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setVisible(false);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, once]);

  return [ref, visible];
}

function SectionEditButton({
  sectionId,
  label,
  editMode,
  onSelectSection,
}: {
  sectionId: string;
  label: string;
  editMode?: boolean;
  onSelectSection?: (id: string) => void;
}) {
  if (!editMode || !onSelectSection) return null;
  return (
    <button
      type="button"
      onClick={() => onSelectSection(sectionId)}
      className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 relative z-20"
      style={{
        backgroundColor: 'var(--pf-accent)',
        color: 'var(--pf-accent-fg)',
      }}
      aria-label={`Modifier la section ${label}`}
    >
      <Pencil size={12} />
      <span>Modifier</span>
    </button>
  );
}

function FaqAccordion({
  items,
  editMode,
  onUpdateItem,
}: {
  items: PortfolioFaqItem[];
  editMode?: boolean;
  onUpdateItem?: (idx: number, patch: Record<string, unknown>) => void;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  if (items.length === 0) return null;
  const canEdit = Boolean(editMode && onUpdateItem);
  return (
    <div className="divide-y" style={{ borderColor: 'var(--pf-border)' }}>
      {items.map((item, idx) => {
        const isOpen = canEdit || openIdx === idx;
        return (
          <div key={item.id || idx} className="py-1" style={{ borderColor: 'var(--pf-border)' }}>
            <div className="w-full py-4 flex items-center justify-between gap-4 text-left group">
              {canEdit ? (
                <InlineEditableText
                  as="span"
                  value={item.question}
                  editable
                  placeholder="Question"
                  className="text-base font-semibold leading-snug flex-1"
                  style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                  onCommit={(val) => onUpdateItem!(idx, { question: val })}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex-1 text-left cursor-pointer"
                >
                  <span
                    className="text-base font-semibold leading-snug group-hover:opacity-80 transition-opacity"
                    style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                  >
                    {item.question}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
                aria-expanded={isOpen}
                aria-label="Afficher ou masquer la réponse"
                className="shrink-0 cursor-pointer"
              >
                <ChevronDown
                  size={18}
                  className={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  style={{ color: 'var(--pf-muted)' }}
                />
              </button>
            </div>
            {isOpen && (
              <InlineEditableText
                as="p"
                value={item.answer}
                editable={canEdit}
                multiline
                placeholder="Réponse"
                className="pb-5 text-sm leading-relaxed max-w-3xl"
                style={{ color: 'var(--pf-muted)' }}
                onCommit={canEdit ? (val) => onUpdateItem!(idx, { answer: val }) : undefined}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CustomBlocksRenderer({
  blocks,
  cardHover,
  cardRadius,
  galleryImages,
  editMode,
  onUpdateBlock,
  onRemoveBlock,
}: {
  blocks: PortfolioSectionBlock[];
  cardHover: string;
  cardRadius: string;
  galleryImages: PortfolioData['galleryImages'];
  editMode?: boolean;
  onUpdateBlock?: (blockIndex: number, patch: Partial<PortfolioSectionBlock>) => void;
  onRemoveBlock?: (blockIndex: number) => void;
}) {
  const canEdit = Boolean(editMode && onUpdateBlock);
  const wrapEditable = (bi: number, node: React.ReactNode) => {
    if (!editMode || !onRemoveBlock) return node;
    return (
      <div key={blocks[bi]?.id || bi} className="relative group/freeblk">
        {node}
        <button
          type="button"
          title="Supprimer ce bloc"
          aria-label="Supprimer ce bloc"
          onClick={(e) => {
            e.stopPropagation();
            onRemoveBlock(bi);
          }}
          className="absolute -top-2 right-0 opacity-0 group-hover/freeblk:opacity-100 focus:opacity-100 transition-opacity px-2 py-0.5 rounded-[3px] bg-rose-600 text-white text-[10px] font-medium shadow-sm cursor-pointer"
        >
          Supprimer
        </button>
      </div>
    );
  };
  return (
    <div className="space-y-6">
      {blocks.map((blk, bi) => {
        const alignClass =
          blk.align === 'center' ? 'text-center mx-auto' : blk.align === 'right' ? 'text-right ml-auto' : '';
        switch (blk.kind) {
          case 'heading':
            return wrapEditable(
              bi,
              <div key={blk.id || bi} className={`space-y-1.5 max-w-3xl ${alignClass}`}>
                {(blk.title || canEdit) && (
                  <h3
                    className="text-xl sm:text-2xl font-bold tracking-tight"
                    style={{
                      color: blk.accent ? 'var(--pf-accent)' : 'var(--pf-text)',
                      fontFamily: 'var(--pf-font-display)',
                    }}
                  >
                    <InlineEditableText
                      as="span"
                      value={blk.title || ''}
                      editable={canEdit}
                      placeholder="Titre du bloc…"
                      onCommit={canEdit ? (val) => onUpdateBlock!(bi, { title: val }) : undefined}
                    />
                  </h3>
                )}
                {(blk.subtitle || canEdit) && (
                  <InlineEditableText
                    as="p"
                    value={blk.subtitle || ''}
                    editable={canEdit}
                    multiline
                    placeholder="Sous-titre (optionnel)…"
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={canEdit ? (val) => onUpdateBlock!(bi, { subtitle: val }) : undefined}
                  />
                )}
              </div>
            );
          case 'text':
            return (blk.body || canEdit)
              ? wrapEditable(
                  bi,
                  <InlineEditableText
                    key={blk.id || bi}
                    as="p"
                    value={blk.body || ''}
                    editable={canEdit}
                    multiline
                    placeholder="Écrivez votre texte ici…"
                    className={`text-[15px] leading-relaxed max-w-3xl whitespace-pre-line ${alignClass}`}
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={canEdit ? (val) => onUpdateBlock!(bi, { body: val }) : undefined}
                  />
                )
              : null;
          case 'quote':
            return wrapEditable(
              bi,
              <blockquote
                key={blk.id || bi}
                className={`p-6 sm:p-8 max-w-3xl relative ${cardHover} ${alignClass}`}
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: '1px solid var(--pf-border)',
                  borderTop: '2px solid var(--pf-accent)',
                  borderRadius: cardRadius,
                }}
              >
                <Quote size={20} className="mb-3 opacity-60" style={{ color: 'var(--pf-accent)' }} />
                <InlineEditableText
                  as="p"
                  value={blk.body || blk.title || ''}
                  editable={canEdit}
                  multiline
                  placeholder="Citation…"
                  className="text-lg sm:text-xl font-semibold leading-snug"
                  style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                  onCommit={canEdit ? (val) => onUpdateBlock!(bi, { body: val }) : undefined}
                />
                {(blk.subtitle || canEdit) && (
                  <footer className="mt-3 text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                    — <InlineEditableText
                      as="span"
                      value={blk.subtitle || ''}
                      editable={canEdit}
                      placeholder="Auteur"
                      onCommit={canEdit ? (val) => onUpdateBlock!(bi, { subtitle: val }) : undefined}
                    />
                  </footer>
                )}
              </blockquote>
            );
          case 'callout':
            return (
              <div
                key={blk.id || bi}
                className={`p-5 sm:p-6 space-y-2 ${cardHover}`}
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: `1px solid ${blk.accent ? 'var(--pf-accent)' : 'var(--pf-border)'}`,
                  borderRadius: cardRadius,
                }}
              >
                {blk.title && (
                  <div
                    className="text-base font-bold"
                    style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                  >
                    {blk.title}
                  </div>
                )}
                {blk.body && (
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                    {blk.body}
                  </p>
                )}
              </div>
            );
          case 'metrics':
            return (
              <div key={blk.id || bi} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {(blk.items || []).map((it, ii) => (
                  <div
                    key={String(it.id || ii)}
                    className={`p-5 space-y-1 ${cardHover}`}
                    style={{
                      backgroundColor: 'var(--pf-surface)',
                      border: '1px solid var(--pf-border)',
                      borderRadius: cardRadius,
                    }}
                  >
                    <div
                      className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums"
                      style={{ color: 'var(--pf-accent)' }}
                    >
                      {String(it.value || '')}
                    </div>
                    <div className="text-sm font-semibold" style={{ color: 'var(--pf-text)' }}>
                      {String(it.label || it.title || '')}
                    </div>
                    {it.subtitle ? (
                      <div className="text-xs" style={{ color: 'var(--pf-muted)' }}>
                        {String(it.subtitle)}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            );
          case 'checklist':
            return (
              <ul key={blk.id || bi} className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl">
                {(blk.values || []).map((val, vi) => (
                  <li key={vi} className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--pf-text)' }}>
                    <Check size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--pf-accent)' }} />
                    <span>{val}</span>
                  </li>
                ))}
              </ul>
            );
          case 'badges':
            return (
              <div key={blk.id || bi} className="flex flex-wrap gap-2">
                {(blk.values || []).map((val, vi) => (
                  <span
                    key={vi}
                    className="px-3 py-1.5 text-xs font-semibold rounded-full border"
                    style={{
                      backgroundColor: 'var(--pf-surface)',
                      borderColor: 'var(--pf-border)',
                      color: 'var(--pf-text)',
                    }}
                  >
                    {val}
                  </span>
                ))}
              </div>
            );
          case 'cards':
            return (
              <div key={blk.id || bi} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {(blk.items || []).map((it, ii) => (
                  <article
                    key={String(it.id || ii)}
                    className={`p-5 space-y-2 ${cardHover}`}
                    style={{
                      backgroundColor: 'var(--pf-surface)',
                      border: '1px solid var(--pf-border)',
                      borderRadius: cardRadius,
                    }}
                  >
                    {it.subtitle ? (
                      <div className="text-xs font-mono" style={{ color: 'var(--pf-accent)' }}>
                        {String(it.subtitle)}
                      </div>
                    ) : null}
                    <h4
                      className="text-base font-semibold"
                      style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                    >
                      {String(it.title || it.name || '')}
                    </h4>
                    {it.description ? (
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                        {String(it.description)}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            );
          case 'timeline':
            return (
              <ol
                key={blk.id || bi}
                className="relative pl-6 space-y-6 border-l"
                style={{ borderColor: 'var(--pf-border)' }}
              >
                {(blk.items || []).map((it, ii) => (
                  <li key={String(it.id || ii)} className="relative space-y-1">
                    <span
                      className="absolute -left-[29px] top-1.5 h-3 w-3 rounded-full"
                      style={{ backgroundColor: 'var(--pf-accent)' }}
                    />
                    {it.period ? (
                      <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                        {String(it.period)}
                      </div>
                    ) : null}
                    <div
                      className="text-base font-semibold"
                      style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                    >
                      {String(it.title || '')}
                    </div>
                    {it.description ? (
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                        {String(it.description)}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            );
          case 'steps':
            return (
              <div key={blk.id || bi} className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {(blk.items || []).map((it, ii) => (
                  <div
                    key={String(it.id || ii)}
                    className={`p-5 space-y-2 ${cardHover}`}
                    style={{
                      backgroundColor: 'var(--pf-surface)',
                      border: '1px solid var(--pf-border)',
                      borderRadius: cardRadius,
                    }}
                  >
                    <div className="text-xs font-mono font-bold" style={{ color: 'var(--pf-accent)' }}>
                      {String(it.step || String(ii + 1).padStart(2, '0'))}
                    </div>
                    <h4
                      className="text-base font-bold"
                      style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                    >
                      {String(it.title || '')}
                    </h4>
                    {it.description ? (
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                        {String(it.description)}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            );
          case 'accordion':
            return (
              <FaqAccordion
                key={blk.id || bi}
                items={(blk.items || []).map((it, ii) => ({
                  id: String(it.id || ii),
                  question: String(it.question || it.title || ''),
                  answer: String(it.answer || it.description || it.body || ''),
                }))}
              />
            );
          case 'progress':
            return (
              <div key={blk.id || bi} className="space-y-4 max-w-3xl">
                {(blk.items || []).map((it, ii) => {
                  const pct = Math.max(0, Math.min(100, Number(it.value ?? it.percent ?? 80)));
                  return (
                    <div key={String(it.id || ii)} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span style={{ color: 'var(--pf-text)' }}>{String(it.label || it.title || '')}</span>
                        <span className="font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                          {pct}%
                        </span>
                      </div>
                      <div
                        className="h-2 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--pf-border)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${pct}%`, backgroundColor: 'var(--pf-accent)' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          case 'image': {
            const direct = safeMediaSrc(blk.imageUrl);
            const resolved = direct || galleryImages.find((g) => g.id === blk.id)?.url || '';
            if (!resolved) return null;
            return (
              <div
                key={blk.id || bi}
                className={`overflow-hidden max-w-4xl aspect-[16/9] ${cardHover}`}
                style={{ borderRadius: cardRadius, border: '1px solid var(--pf-border)' }}
              >
                <img
                  src={resolved}
                  alt={blk.imageAlt || blk.title || 'Visuel'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            );
          }
          case 'gallery': {
            const imgs = (blk.images || [])
              .map((im) => ({ ...im, safeUrl: safeMediaSrc(im.url) }))
              .filter((im) => Boolean(im.safeUrl));
            if (imgs.length === 0) return null;
            const galCols = gridColsClass(blk.columns || 3);
            return (
              <div key={blk.id || bi} className="space-y-3">
                {blk.title && (
                  <h3
                    className="text-lg font-bold tracking-tight"
                    style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                  >
                    {blk.title}
                  </h3>
                )}
                <div className={`grid ${galCols} gap-3.5 sm:gap-4`}>
                  {imgs.map((img, gi) => (
                    <figure
                      key={img.id || gi}
                      className={`overflow-hidden ${cardHover}`}
                      style={{
                        borderRadius: cardRadius,
                        border: '1px solid var(--pf-border)',
                        backgroundColor: 'var(--pf-surface)',
                      }}
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <img
                          src={img.safeUrl}
                          alt={img.alt || img.caption || `Image ${gi + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      {img.caption && (
                        <figcaption
                          className="px-3 py-2 text-xs leading-snug"
                          style={{ color: 'var(--pf-muted)' }}
                        >
                          {img.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </div>
            );
          }
          case 'video': {
            const embed = toSafeVideoEmbedUrl(blk.videoUrl);
            if (!embed) return null;
            return (
              <div
                key={blk.id || bi}
                className="overflow-hidden max-w-4xl aspect-video"
                style={{ borderRadius: cardRadius, border: '1px solid var(--pf-border)' }}
              >
                <iframe
                  src={embed}
                  title={blk.title || 'Vidéo'}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            );
          }
          case 'buttons':
            return (
              <div key={blk.id || bi} className="flex flex-wrap gap-3">
                {(blk.buttons || []).map((btn, idx) => {
                  const href = safeLinkHref(btn.url);
                  if (!href || !btn.label) return null;
                  const isExternal = href.startsWith('http');
                  const isPrimary = btn.variant !== 'secondary' && btn.variant !== 'ghost';
                  return (
                    <a
                      key={idx}
                      href={href}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      className={`h-10 px-5 text-xs font-semibold inline-flex items-center gap-2 transition-all hover:opacity-90 ${cardHover}`}
                      style={{
                        borderRadius: 'var(--pf-radius-sm)',
                        backgroundColor: isPrimary ? 'var(--pf-accent)' : 'transparent',
                        color: isPrimary ? 'var(--pf-accent-fg)' : 'var(--pf-text)',
                        border: btn.variant === 'secondary' ? '1px solid var(--pf-border)' : 'none',
                      }}
                    >
                      <span>{btn.label}</span>
                      <ArrowUpRight size={14} />
                    </a>
                  );
                })}
              </div>
            );
          case 'divider':
            return <hr key={blk.id || bi} style={{ borderColor: 'var(--pf-border)' }} />;
          case 'spacer':
            return (
              <div
                key={blk.id || bi}
                className={blk.size === 'lg' ? 'h-12' : blk.size === 'sm' ? 'h-4' : 'h-8'}
                aria-hidden="true"
              />
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

export function AnimatedPortfolioSection({
  section,
  data,
  editMode,
  onSelectSection,
  onUpdateSectionField,
  onUpdateSectionDataField,
  onUpdateSectionItemField,
  onUpdateFreeBlock,
  onRemoveFreeBlock,
  containerClassName,
}: {
  section: PortfolioSection;
  data: PortfolioData;
  editMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
  onUpdateSectionField?: (sectionId: string, field: 'title' | 'subtitle' | 'body', value: string) => void;
  onUpdateSectionDataField?: (sectionId: string, patch: Record<string, unknown>) => void;
  onUpdateSectionItemField?: (sectionId: string, itemIndex: number, patch: Record<string, unknown>) => void;
  onUpdateFreeBlock?: (sectionId: string, blockIndex: number, patch: Partial<PortfolioSectionBlock>) => void;
  onRemoveFreeBlock?: (sectionId: string, blockIndex: number) => void;
  containerClassName: string;
}) {
  const anim = section.animation || {};
  const vs = section.visualStyle || {};
  const globalMotion = data.motion;

  const entrance = anim.entrance ?? globalMotion?.defaultEntrance ?? 'none';
  const hover = anim.hover ?? globalMotion?.defaultHover ?? 'none';
  const ambient = anim.ambient ?? 'none';
  const durationMs = Math.max(150, Math.min(2000, Number(anim.durationMs ?? 600)));
  const delayMs = Math.max(0, Math.min(1500, Number(anim.delayMs ?? 0)));
  const once = anim.once ?? true;
  const shouldObserve = !editMode && entrance !== 'none' && entrance !== 'float' && entrance !== 'pulse-glow';
  const [sectionRef, visible] = useScrollReveal(shouldObserve, once);

  const items = Array.isArray(section.data.items)
    ? (section.data.items as Array<Record<string, unknown>>)
    : [];
  const custom = section.data as PortfolioCustomData;
  const cardHover = hoverClass(hover);
  const cardRadius = radiusFromStyle(vs.radius);
  const colsCls = gridColsClass(vs.columns);

  const customVars: Record<string, string> = {};
  const accentOverride = safeHex(vs.accentColor);
  const bgOverride = safeHex(vs.backgroundColor);
  const textOverride = safeHex(vs.textColor);
  if (accentOverride) customVars['--pf-accent'] = accentOverride;
  if (textOverride) customVars['--pf-text'] = textOverride;
  const bodySizeOverride =
    typeof vs.bodySizePx === 'number' && vs.bodySizePx >= 11 && vs.bodySizePx <= 32
      ? `${vs.bodySizePx}px`
      : vs.fontScale
        ? ({ sm: '13px', md: '15px', lg: '17px', xl: '19px', '2xl': '22px' } as Record<string, string>)[
            vs.fontScale
          ]
        : undefined;
  const headingScaleClass =
    vs.headingScale === 'sm'
      ? 'text-xl sm:text-2xl'
      : vs.headingScale === 'lg'
        ? 'text-3xl sm:text-4xl'
        : vs.headingScale === 'xl'
          ? 'text-3xl sm:text-5xl'
          : 'text-2xl sm:text-3xl';

  let sectionBg: string | undefined = bgOverride;
  let sectionBgImage: string | undefined;
  let sectionBgClass = '';
  if (!bgOverride) {
    switch (vs.background) {
      case 'surface':
        sectionBg = 'var(--pf-surface)';
        break;
      case 'accent-soft':
        sectionBgImage = 'linear-gradient(180deg, color-mix(in srgb, var(--pf-accent) 10%, transparent), transparent)';
        break;
      case 'gradient': {
        const from = safeHex(vs.gradientFrom) || 'var(--pf-surface)';
        const to = safeHex(vs.gradientTo) || 'color-mix(in srgb, var(--pf-accent) 18%, var(--pf-bg))';
        const angle = Math.max(0, Math.min(360, Number(vs.gradientAngle ?? 135)));
        sectionBgImage = `linear-gradient(${angle}deg, ${from}, ${to})`;
        break;
      }
      case 'aurora':
        sectionBgImage =
          'radial-gradient(ellipse at 20% 20%, color-mix(in srgb, var(--pf-accent) 22%, transparent), transparent 55%), radial-gradient(ellipse at 80% 80%, color-mix(in srgb, var(--pf-accent) 14%, transparent), transparent 50%)';
        break;
      case 'dots':
        sectionBgClass = 'pf-bg-dots';
        break;
      case 'grid':
        sectionBgClass = 'pf-bg-grid';
        break;
      case 'glass':
        sectionBg = 'color-mix(in srgb, var(--pf-surface) 70%, transparent)';
        break;
      case 'dark-contrast':
        sectionBg = '#0F172A';
        customVars['--pf-text'] = textOverride || '#F8FAFC';
        customVars['--pf-muted'] = '#94A3B8';
        customVars['--pf-surface'] = '#1E293B';
        customVars['--pf-border'] = '#334155';
        break;
      case 'spotlight':
        sectionBgImage = 'radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--pf-accent) 20%, transparent), transparent 65%)';
        break;
      default:
        break;
    }
  }

  const headerAlign =
    vs.alignment === 'center' ? 'text-center items-center' : vs.alignment === 'right' ? 'text-right items-end' : 'items-start';
  const revealCls = shouldObserve && !visible ? 'pf-reveal-pending' : entranceClass(entrance);
  const revealStyle = getRevealStyle(entrance, visible, durationMs, delayMs, anim.easing);
  const py = paddingClass(vs.paddingY) || 'var(--pf-section-py)';
  const innerWidth = maxWidthClass(vs.maxWidth, containerClassName);
  const speedDuration = anim.speed === 'fast' ? '14s' : anim.speed === 'slow' ? '38s' : '24s';

  const dividerStyle =
    vs.divider === 'none'
      ? 'none'
      : vs.divider === 'double'
        ? '3px double var(--pf-border)'
        : '1px solid var(--pf-border)';

  return (
    <section
      ref={sectionRef as React.RefObject<HTMLElement>}
      id={`pf-sec-${section.id}`}
      data-section-id={section.id}
      className={`relative overflow-hidden ${sectionBgClass}`}
      style={{
        ...(customVars as React.CSSProperties),
        paddingBlock: py,
        borderTop: dividerStyle,
        backgroundColor: sectionBg,
        backgroundImage: sectionBgImage,
        color: textOverride || undefined,
        fontSize: bodySizeOverride,
        backdropFilter: vs.background === 'glass' ? 'blur(14px)' : undefined,
      }}
    >
      <PortfolioAmbientLayer effect={ambient} />
      {vs.divider === 'gradient-line' && (
        <div
          className="absolute top-0 inset-x-0 h-[2px]"
          style={{
            background: 'linear-gradient(90deg, transparent, var(--pf-accent), transparent)',
          }}
        />
      )}

      <div className={`${innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className={`flex flex-col gap-2 max-w-2xl ${headerAlign} ${vs.alignment === 'center' ? 'mx-auto' : ''}`}>
            {(vs.eyebrow || vs.badgeText) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {vs.eyebrow && (
                  <span
                    className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em]"
                    style={{ color: 'var(--pf-accent)' }}
                  >
                    {vs.eyebrow}
                  </span>
                )}
                {vs.eyebrow && vs.badgeText && (
                  <span className="text-[11px]" style={{ color: 'var(--pf-muted)' }} aria-hidden="true">
                    ·
                  </span>
                )}
                {vs.badgeText && (
                  <span
                    className="text-[11px] font-mono font-medium tracking-wide"
                    style={{ color: 'var(--pf-muted)' }}
                  >
                    {vs.badgeText}
                  </span>
                )}
              </div>
            )}
            {editMode && onUpdateSectionField ? (
              <InlineEditableText
                as="h2"
                editable
                value={section.title}
                placeholder="Titre de la section…"
                ariaLabel={`Titre de la section ${section.title}`}
                onCommit={(val) => onUpdateSectionField(section.id, 'title', val)}
                className={`${headingScaleClass} font-bold tracking-tight leading-tight`}
                style={{
                  color: 'var(--pf-text)',
                  fontFamily: 'var(--pf-font-display)',
                  textWrap: 'balance',
                }}
              />
            ) : (
              <SplitBlurText
                as="h2"
                text={section.title}
                className={`${headingScaleClass} font-bold tracking-tight leading-tight`}
                style={{
                  color: 'var(--pf-text)',
                  fontFamily: 'var(--pf-font-display)',
                  textWrap: 'balance',
                }}
              />
            )}
            {(section.subtitle || (editMode && onUpdateSectionField)) && (
              editMode && onUpdateSectionField ? (
                <InlineEditableText
                  as="p"
                  editable
                  multiline
                  value={section.subtitle || ''}
                  placeholder="Sous-titre (optionnel)…"
                  ariaLabel={`Sous-titre de la section ${section.title}`}
                  onCommit={(val) => onUpdateSectionField(section.id, 'subtitle', val)}
                  className="text-[0.95em] leading-relaxed"
                  style={{ color: 'var(--pf-muted)' }}
                />
              ) : (
                <p className="text-[0.95em] leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                  {section.subtitle}
                </p>
              )
            )}
          </div>
          <SectionEditButton
            sectionId={section.id}
            label={section.title}
            editMode={editMode}
            onSelectSection={onSelectSection}
          />
        </div>

        {/* Built-in Education */}
        {section.type === 'education' && (
          <div className="divide-y" style={{ borderColor: 'var(--pf-border)' }}>
            {items.map((ed, idx) => (
              <div
                key={String(ed.id || idx)}
                className="py-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 items-baseline"
                style={{ borderColor: 'var(--pf-border)' }}
              >
                <div className="md:col-span-3 text-xs font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                  <InlineEditableText
                    as="span"
                    value={String(ed.year || '')}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    placeholder="Année"
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { year: val }) : undefined}
                  />
                </div>
                <div className="md:col-span-9 space-y-1">
                  <div className="text-base font-semibold" style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                    <InlineEditableText
                      as="span"
                      value={String(ed.degree || 'Formation')}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      placeholder="Diplôme / Titre"
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { degree: val }) : undefined}
                    />
                  </div>
                  <div className="text-sm" style={{ color: 'var(--pf-muted)' }}>
                    <InlineEditableText
                      as="span"
                      value={String(ed.school || '')}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      placeholder="École / Organisme"
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { school: val }) : undefined}
                    />
                  </div>
                  {(ed.details || (editMode && onUpdateSectionItemField)) ? (
                    <InlineEditableText
                      as="p"
                      value={String(ed.details || '')}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      multiline
                      placeholder="Détails (optionnel)"
                      className="text-sm leading-relaxed pt-1"
                      style={{ color: 'var(--pf-muted)' }}
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { details: val }) : undefined}
                    />
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* FAQ */}
        {section.type === 'faq' && (
          <FaqAccordion
            items={items as unknown as PortfolioFaqItem[]}
            editMode={editMode}
            onUpdateItem={
              editMode && onUpdateSectionItemField
                ? (idx, patch) => onUpdateSectionItemField(section.id, idx, patch)
                : undefined
            }
          />
        )}

        {/* Awards */}
        {section.type === 'awards' && (
          <div className={`grid ${colsCls} gap-5`}>
            {(items as unknown as PortfolioAwardItem[]).map((awd, idx) => (
              <article
                key={awd.id || idx}
                className={`p-6 flex flex-col gap-2 ${cardHover}`}
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: '1px solid var(--pf-border)',
                  borderRadius: cardRadius,
                }}
              >
                <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                  <InlineEditableText
                    as="span"
                    value={awd.year || ''}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    placeholder="Année"
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { year: val }) : undefined}
                  />
                  {(awd.issuer || (editMode && onUpdateSectionItemField)) && (
                    <>
                      {' · '}
                      <InlineEditableText
                        as="span"
                        value={awd.issuer || ''}
                        editable={Boolean(editMode && onUpdateSectionItemField)}
                        placeholder="Organisme"
                        onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { issuer: val }) : undefined}
                      />
                    </>
                  )}
                </div>
                <h3 className="text-base font-semibold leading-snug" style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                  <InlineEditableText
                    as="span"
                    value={awd.title || ''}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    placeholder="Titre de la distinction"
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { title: val }) : undefined}
                  />
                </h3>
                {(awd.description || (editMode && onUpdateSectionItemField)) && (
                  <InlineEditableText
                    as="p"
                    value={awd.description || ''}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    multiline
                    placeholder="Description (optionnel)"
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { description: val }) : undefined}
                  />
                )}
              </article>
            ))}
          </div>
        )}

        {/* Pricing */}
        {section.type === 'pricing' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {(items as unknown as PortfolioPricingItem[]).map((plan, idx) => (
              <article
                key={plan.id || idx}
                className={`p-6 sm:p-7 flex flex-col gap-5 ${cardHover}`}
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: plan.highlighted ? '1px solid var(--pf-accent)' : '1px solid var(--pf-border)',
                  borderRadius: cardRadius,
                }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold" style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                      <InlineEditableText
                        as="span"
                        value={plan.name || ''}
                        editable={Boolean(editMode && onUpdateSectionItemField)}
                        placeholder="Nom de l'offre"
                        onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { name: val }) : undefined}
                      />
                    </h3>
                    {plan.highlighted && <span className="text-xs font-semibold" style={{ color: 'var(--pf-accent)' }}>Recommandé</span>}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <InlineEditableText
                      as="span"
                      value={plan.price || ''}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      placeholder="Prix"
                      className="text-2xl font-bold font-mono tabular-nums"
                      style={{ color: 'var(--pf-text)' }}
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { price: val }) : undefined}
                    />
                    {(plan.period || (editMode && onUpdateSectionItemField)) && (
                      <span className="text-xs" style={{ color: 'var(--pf-muted)' }}>
                        / <InlineEditableText
                          as="span"
                          value={plan.period || ''}
                          editable={Boolean(editMode && onUpdateSectionItemField)}
                          placeholder="période"
                          onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { period: val }) : undefined}
                        />
                      </span>
                    )}
                  </div>
                  <InlineEditableText
                    as="p"
                    value={plan.description || ''}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    multiline
                    placeholder="Description de l'offre"
                    className="text-sm leading-relaxed pt-1"
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { description: val }) : undefined}
                  />
                </div>
                {Array.isArray(plan.features) && plan.features.length > 0 && (
                  <ul className="space-y-2.5 text-sm flex-1" style={{ color: 'var(--pf-text)' }}>
                    {plan.features.map((feat, fi) => (
                      <li key={fi} className="flex items-start gap-2.5">
                        <Check size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--pf-accent)' }} />
                        <InlineEditableText
                          as="span"
                          value={feat}
                          editable={Boolean(editMode && onUpdateSectionItemField)}
                          placeholder="Caractéristique"
                          onCommit={
                            editMode && onUpdateSectionItemField
                              ? (val) => {
                                  const nextFeatures = [...plan.features];
                                  nextFeatures[fi] = val;
                                  onUpdateSectionItemField(section.id, idx, { features: nextFeatures });
                                }
                              : undefined
                          }
                        />
                      </li>
                    ))}
                  </ul>
                )}
                {(plan.ctaLabel || (editMode && onUpdateSectionItemField)) && (
                  <a
                    href={editMode ? undefined : '#pf-contact'}
                    onClick={editMode ? (e) => e.preventDefault() : undefined}
                    className="h-10 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={{
                      borderRadius: 'var(--pf-radius-sm)',
                      backgroundColor: plan.highlighted ? 'var(--pf-accent)' : 'transparent',
                      color: plan.highlighted ? 'var(--pf-accent-fg)' : 'var(--pf-text)',
                      border: plan.highlighted ? 'none' : '1px solid var(--pf-border)',
                    }}
                  >
                    <InlineEditableText
                      as="span"
                      value={plan.ctaLabel || ''}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      placeholder="Texte du bouton"
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { ctaLabel: val }) : undefined}
                    />
                    <ArrowUpRight size={14} />
                  </a>
                )}
              </article>
            ))}
          </div>
        )}

        {/* Timeline */}
        {(section.type === 'timeline' || (section.type === 'custom' && section.layout === 'timeline')) && (
          <ol className="relative pl-6 sm:pl-8 space-y-7 border-l" style={{ borderColor: 'var(--pf-border)' }}>
            {items.map((it, idx) => (
              <li key={String(it.id || idx)} className="relative">
                <span
                  className="absolute -left-[31px] sm:-left-[39px] top-1.5 h-3.5 w-3.5 rounded-full ring-4"
                  style={{ backgroundColor: 'var(--pf-accent)', boxShadow: '0 0 0 4px var(--pf-bg)' }}
                />
                <div
                  className={`p-5 space-y-1.5 ${cardHover}`}
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: cardRadius,
                  }}
                >
                  {(it.period || (editMode && onUpdateSectionItemField)) ? (
                    <div className="text-xs font-mono font-bold tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                      <InlineEditableText
                        as="span"
                        value={String(it.period || '')}
                        editable={Boolean(editMode && onUpdateSectionItemField)}
                        placeholder="Période"
                        onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { period: val }) : undefined}
                      />
                    </div>
                  ) : null}
                  <h3 className="text-base font-bold" style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                    <InlineEditableText
                      as="span"
                      value={String(it.title || it.name || '')}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      placeholder="Titre"
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { title: val }) : undefined}
                    />
                  </h3>
                  {(it.subtitle || (editMode && onUpdateSectionItemField)) ? (
                    <div className="text-xs font-medium" style={{ color: 'var(--pf-muted)' }}>
                      <InlineEditableText
                        as="span"
                        value={String(it.subtitle || '')}
                        editable={Boolean(editMode && onUpdateSectionItemField)}
                        placeholder="Sous-titre"
                        onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { subtitle: val }) : undefined}
                      />
                    </div>
                  ) : null}
                  {(it.description || (editMode && onUpdateSectionItemField)) ? (
                    <InlineEditableText
                      as="p"
                      value={String(it.description || '')}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      multiline
                      placeholder="Description"
                      className="text-sm leading-relaxed pt-1"
                      style={{ color: 'var(--pf-muted)' }}
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { description: val }) : undefined}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        )}

        {/* Process / Steps */}
        {(section.type === 'process' || (section.type === 'custom' && section.layout === 'process')) && (
          <div className={`grid ${colsCls} gap-5`}>
            {items.map((it, idx) => (
              <article
                key={String(it.id || idx)}
                className={`p-6 space-y-3 ${cardHover}`}
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: '1px solid var(--pf-border)',
                  borderRadius: cardRadius,
                }}
              >
                <div
                  className="h-9 w-9 rounded-full inline-flex items-center justify-center text-xs font-mono font-bold"
                  style={{ backgroundColor: 'var(--pf-accent)', color: 'var(--pf-accent-fg)' }}
                >
                  <InlineEditableText
                    as="span"
                    value={String(it.step || String(idx + 1).padStart(2, '0'))}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    placeholder="01"
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { step: val }) : undefined}
                  />
                </div>
                <h3 className="text-lg font-bold" style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                  <InlineEditableText
                    as="span"
                    value={String(it.title || it.name || '')}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    placeholder="Nom de l’étape"
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { title: val }) : undefined}
                  />
                </h3>
                {(it.description || (editMode && onUpdateSectionItemField)) ? (
                  <InlineEditableText
                    as="p"
                    value={String(it.description || '')}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    multiline
                    placeholder="Description de l’étape"
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { description: val }) : undefined}
                  />
                ) : null}
              </article>
            ))}
          </div>
        )}

        {/* CTA Banner */}
        {section.type === 'cta' && (() => {
          const primaryHref = safeLinkHref(custom.ctaUrl);
          const secondaryHref = safeLinkHref(custom.secondaryCtaUrl);
          return (
            <div
              className={`p-8 sm:p-12 space-y-6 ${vs.alignment === 'center' ? 'text-center' : ''} ${cardHover}`}
              style={{
                background: 'linear-gradient(135deg, color-mix(in srgb, var(--pf-accent) 16%, var(--pf-surface)), var(--pf-surface))',
                border: '1px solid color-mix(in srgb, var(--pf-accent) 35%, var(--pf-border))',
                borderRadius: cardRadius,
              }}
            >
              {(custom.body || (editMode && onUpdateSectionField)) && (
                <InlineEditableText
                  as="p"
                  value={custom.body || ''}
                  editable={Boolean(editMode && onUpdateSectionField)}
                  multiline
                  placeholder="Écrivez votre appel à l’action…"
                  className={`text-base sm:text-lg leading-relaxed max-w-2xl ${vs.alignment === 'center' ? 'mx-auto' : ''}`}
                  style={{ color: 'var(--pf-text)' }}
                  onCommit={editMode && onUpdateSectionField ? (val) => onUpdateSectionField(section.id, 'body', val) : undefined}
                />
              )}
              <div className={`flex flex-wrap gap-3 ${vs.alignment === 'center' ? 'justify-center' : ''}`}>
                {custom.ctaLabel && primaryHref && (
                  <a
                    href={editMode ? undefined : primaryHref}
                    onClick={editMode ? (e) => e.preventDefault() : undefined}
                    target={!editMode && primaryHref.startsWith('http') ? '_blank' : undefined}
                    rel={!editMode && primaryHref.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="h-11 px-6 text-sm font-semibold inline-flex items-center gap-2 transition-transform hover:-translate-y-0.5 pf-hover-shine"
                    style={{
                      backgroundColor: 'var(--pf-accent)',
                      color: 'var(--pf-accent-fg)',
                      borderRadius: 'var(--pf-radius-sm)',
                    }}
                  >
                    <InlineEditableText
                      as="span"
                      value={custom.ctaLabel}
                      editable={Boolean(editMode && onUpdateSectionDataField)}
                      placeholder="Bouton"
                      onCommit={editMode && onUpdateSectionDataField ? (val) => onUpdateSectionDataField(section.id, { ctaLabel: val }) : undefined}
                    />
                    <ArrowUpRight size={16} />
                  </a>
                )}
                {custom.secondaryCtaLabel && secondaryHref && (
                  <a
                    href={editMode ? undefined : secondaryHref}
                    onClick={editMode ? (e) => e.preventDefault() : undefined}
                    target={!editMode && secondaryHref.startsWith('http') ? '_blank' : undefined}
                    rel={!editMode && secondaryHref.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="h-11 px-6 text-sm font-semibold inline-flex items-center gap-2 border transition-opacity hover:opacity-80"
                    style={{
                      borderColor: 'var(--pf-border)',
                      color: 'var(--pf-text)',
                      borderRadius: 'var(--pf-radius-sm)',
                    }}
                  >
                    <InlineEditableText
                      as="span"
                      value={custom.secondaryCtaLabel}
                      editable={Boolean(editMode && onUpdateSectionDataField)}
                      placeholder="Bouton"
                      onCommit={editMode && onUpdateSectionDataField ? (val) => onUpdateSectionDataField(section.id, { secondaryCtaLabel: val }) : undefined}
                    />
                  </a>
                )}
              </div>
            </div>
          );
        })()}

        {/* Quote / Manifesto */}
        {section.type === 'quote' && (
          <blockquote
            className={`p-8 sm:p-12 space-y-4 ${vs.alignment === 'center' ? 'text-center mx-auto max-w-4xl' : 'max-w-4xl'} ${cardHover}`}
            style={{
              backgroundColor: 'var(--pf-surface)',
              border: '1px solid var(--pf-border)',
              borderLeft: vs.alignment === 'center' ? '1px solid var(--pf-border)' : '4px solid var(--pf-accent)',
              borderRadius: cardRadius,
            }}
          >
            <Quote size={28} className={vs.alignment === 'center' ? 'mx-auto opacity-70' : 'opacity-70'} style={{ color: 'var(--pf-accent)' }} />
            <p
              className="text-xl sm:text-3xl font-bold leading-snug tracking-tight"
              style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
            >
              “
              <InlineEditableText
                as="span"
                value={custom.body || section.subtitle || ''}
                editable={Boolean(editMode && onUpdateSectionField)}
                multiline
                placeholder="Votre citation…"
                onCommit={editMode && onUpdateSectionField ? (val) => onUpdateSectionField(section.id, 'body', val) : undefined}
              />
              ”
            </p>
            {(custom.quoteAuthor || custom.quoteRole || (editMode && onUpdateSectionDataField)) && (
              <footer className="text-sm font-mono" style={{ color: 'var(--pf-muted)' }}>
                <InlineEditableText
                  as="span"
                  value={custom.quoteAuthor || ''}
                  editable={Boolean(editMode && onUpdateSectionDataField)}
                  placeholder="Auteur"
                  onCommit={editMode && onUpdateSectionDataField ? (val) => onUpdateSectionDataField(section.id, { quoteAuthor: val }) : undefined}
                />
                {(custom.quoteRole || (editMode && onUpdateSectionDataField)) && (
                  <>
                    {' — '}
                    <InlineEditableText
                      as="span"
                      value={custom.quoteRole || ''}
                      editable={Boolean(editMode && onUpdateSectionDataField)}
                      placeholder="Rôle"
                      onCommit={editMode && onUpdateSectionDataField ? (val) => onUpdateSectionDataField(section.id, { quoteRole: val }) : undefined}
                    />
                  </>
                )}
              </footer>
            )}
          </blockquote>
        )}

        {/* Gallery */}
        {(section.type === 'gallery' || (section.type === 'custom' && section.layout === 'gallery')) && (
          <div className={`grid ${colsCls} gap-5`}>
            {items.map((it, idx) => {
              const src = safeMediaSrc(it.imageUrl || it.url) || data.galleryImages.find((g) => g.id === it.imageId)?.url || '';
              if (!src) return null;
              return (
                <figure
                  key={String(it.id || idx)}
                  className={`overflow-hidden ${cardHover}`}
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: cardRadius,
                  }}
                >
                  <div className="aspect-[16/10] overflow-hidden">
                    <img src={src} alt={String(it.title || section.title)} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                  {(Boolean(it.title || it.description) || Boolean(editMode && onUpdateSectionItemField)) && (
                    <figcaption className="p-4 space-y-1">
                      {(it.title || (editMode && onUpdateSectionItemField)) ? (
                        <div className="text-sm font-semibold" style={{ color: 'var(--pf-text)' }}>
                          <InlineEditableText
                            as="span"
                            value={String(it.title || '')}
                            editable={Boolean(editMode && onUpdateSectionItemField)}
                            placeholder="Titre de l'image"
                            onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { title: val }) : undefined}
                          />
                        </div>
                      ) : null}
                      {(it.description || (editMode && onUpdateSectionItemField)) ? (
                        <InlineEditableText
                          as="p"
                          value={String(it.description || '')}
                          editable={Boolean(editMode && onUpdateSectionItemField)}
                          multiline
                          placeholder="Légende"
                          className="text-xs leading-relaxed"
                          style={{ color: 'var(--pf-muted)' }}
                          onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { description: val }) : undefined}
                        />
                      ) : null}
                    </figcaption>
                  )}
                </figure>
              );
            })}
          </div>
        )}

        {/* Marquee */}
        {(section.type === 'marquee' || (section.type === 'custom' && section.layout === 'marquee')) && (() => {
          const words = Array.isArray(custom.badges) && custom.badges.length > 0
            ? custom.badges
            : items.map((it) => String(it.title || it.label || it.name || '')).filter(Boolean);
          if (words.length === 0) return null;
          const speedSec = anim.speed === 'fast' ? 16 : anim.speed === 'slow' ? 40 : 26;
          return (
            <div style={{ borderTop: '1px solid var(--pf-border)', borderBottom: '1px solid var(--pf-border)' }}>
              <PortfolioMarqueeRibbon
                items={words}
                separator="◆"
                durationSec={speedSec}
                itemClassName="text-sm sm:text-base font-semibold tracking-tight"
              />
            </div>
          );
        })()}

        {/* Comparison */}
        {(section.type === 'comparison' || (section.type === 'custom' && section.layout === 'comparison')) && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((col, idx) => {
              const bullets = Array.isArray(col.bullets) ? (col.bullets as string[]) : [];
              const hi = Boolean(col.highlighted);
              return (
                <article
                  key={String(col.id || idx)}
                  className={`p-6 space-y-4 ${cardHover}`}
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: hi ? '2px solid var(--pf-accent)' : '1px solid var(--pf-border)',
                    borderRadius: cardRadius,
                  }}
                >
                  <div>
                    <h3 className="text-lg font-bold" style={{ color: hi ? 'var(--pf-accent)' : 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                      <InlineEditableText
                        as="span"
                        value={String(col.title || '')}
                        editable={Boolean(editMode && onUpdateSectionItemField)}
                        placeholder="Titre de colonne"
                        onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { title: val }) : undefined}
                      />
                    </h3>
                    {(col.subtitle || (editMode && onUpdateSectionItemField)) ? (
                      <InlineEditableText
                        as="p"
                        value={String(col.subtitle || '')}
                        editable={Boolean(editMode && onUpdateSectionItemField)}
                        placeholder="Sous-titre"
                        className="text-xs mt-1"
                        style={{ color: 'var(--pf-muted)' }}
                        onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { subtitle: val }) : undefined}
                      />
                    ) : null}
                  </div>
                  <ul className="space-y-2.5 text-sm" style={{ color: 'var(--pf-text)' }}>
                    {bullets.map((b, bi) => (
                      <li key={bi} className="flex items-start gap-2.5">
                        <Check size={15} className="shrink-0 mt-0.5" style={{ color: hi ? 'var(--pf-accent)' : 'var(--pf-muted)' }} />
                        <InlineEditableText
                          as="span"
                          value={String(b)}
                          editable={Boolean(editMode && onUpdateSectionItemField)}
                          placeholder="Point"
                          onCommit={
                            editMode && onUpdateSectionItemField
                              ? (val) => {
                                  const nextBullets = [...bullets];
                                  nextBullets[bi] = val;
                                  onUpdateSectionItemField(section.id, idx, { bullets: nextBullets });
                                }
                              : undefined
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        )}

        {/* Metrics */}
        {section.type === 'metrics' && (
          <div className={`grid ${vs.columns ? colsCls : 'grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-3'} gap-4 sm:gap-5`}>
            {items.map((mt, idx) => (
              <SpotlightCard
                key={String(mt.id || idx)}
                className={`p-4 sm:p-6 space-y-1.5 ${cardHover}`}
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: '1px solid var(--pf-border)',
                  borderRadius: cardRadius,
                }}
              >
                <div className="text-2xl sm:text-4xl font-extrabold font-mono break-words" style={{ color: 'var(--pf-accent)' }}>
                  {editMode && onUpdateSectionItemField ? (
                    <InlineEditableText
                      as="span"
                      value={String(mt.value || '')}
                      editable
                      placeholder="+0%"
                      onCommit={(val) => onUpdateSectionItemField(section.id, idx, { value: val })}
                    />
                  ) : (
                    <CountUpMetric value={String(mt.value || '')} />
                  )}
                </div>
                <div className="text-sm font-bold" style={{ color: 'var(--pf-text)' }}>
                  <InlineEditableText
                    as="span"
                    value={String(mt.label || mt.title || '')}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    placeholder="Libellé"
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { label: val }) : undefined}
                  />
                </div>
                {(mt.subtitle || (editMode && onUpdateSectionItemField)) ? (
                  <div className="text-xs" style={{ color: 'var(--pf-muted)' }}>
                    <InlineEditableText
                      as="span"
                      value={String(mt.subtitle || '')}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      placeholder="Précision"
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { subtitle: val }) : undefined}
                    />
                  </div>
                ) : null}
              </SpotlightCard>
            ))}
          </div>
        )}

        {/* Highlights / Bento */}
        {(section.type === 'highlights' || (section.type === 'custom' && section.layout === 'bento')) && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {items.map((it, idx) => (
              <SpotlightCard
                as="article"
                key={String(it.id || idx)}
                className={`p-6 space-y-2 ${idx === 0 && items.length >= 3 ? 'md:col-span-2' : ''} ${cardHover}`}
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: '1px solid var(--pf-border)',
                  borderRadius: cardRadius,
                }}
              >
                {(it.subtitle || (editMode && onUpdateSectionItemField)) ? (
                  <div className="text-xs font-mono" style={{ color: 'var(--pf-accent)' }}>
                    <InlineEditableText
                      as="span"
                      value={String(it.subtitle || '')}
                      editable={Boolean(editMode && onUpdateSectionItemField)}
                      placeholder="Étiquette"
                      onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { subtitle: val }) : undefined}
                    />
                  </div>
                ) : null}
                <h3 className="text-lg font-bold" style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                  <InlineEditableText
                    as="span"
                    value={String(it.title || it.name || '')}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    placeholder="Titre"
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { title: val }) : undefined}
                  />
                </h3>
                {(it.description || (editMode && onUpdateSectionItemField)) ? (
                  <InlineEditableText
                    as="p"
                    value={String(it.description || '')}
                    editable={Boolean(editMode && onUpdateSectionItemField)}
                    multiline
                    placeholder="Description"
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={editMode && onUpdateSectionItemField ? (val) => onUpdateSectionItemField(section.id, idx, { description: val }) : undefined}
                  />
                ) : null}
              </SpotlightCard>
            ))}
          </div>
        )}

        {/* Video */}
        {section.type === 'video' && (() => {
          const embed = toSafeVideoEmbedUrl(custom.videoUrl);
          const ctaHref = safeLinkHref(custom.ctaUrl);
          return (
            <div className="space-y-5">
              {embed ? (
                <div
                  className={`overflow-hidden aspect-video max-w-4xl ${cardHover}`}
                  style={{ borderRadius: cardRadius, border: '1px solid var(--pf-border)' }}
                >
                  <iframe
                    src={embed}
                    title={section.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div
                  className="p-8 flex items-center gap-3 max-w-2xl"
                  style={{ backgroundColor: 'var(--pf-surface)', border: '1px dashed var(--pf-border)', borderRadius: cardRadius }}
                >
                  <Play size={18} style={{ color: 'var(--pf-accent)' }} />
                  <span className="text-sm" style={{ color: 'var(--pf-muted)' }}>
                    Ajoutez un lien vidéo YouTube, Vimeo ou Loom pour l’afficher ici.
                  </span>
                </div>
              )}
              {(custom.body || (editMode && onUpdateSectionField)) && (
                <InlineEditableText
                  as="p"
                  value={custom.body || ''}
                  editable={Boolean(editMode && onUpdateSectionField)}
                  multiline
                  placeholder="Description de la vidéo"
                  className="text-sm leading-relaxed max-w-3xl"
                  style={{ color: 'var(--pf-muted)' }}
                  onCommit={editMode && onUpdateSectionField ? (val) => onUpdateSectionField(section.id, 'body', val) : undefined}
                />
              )}
              {((custom.ctaLabel && ctaHref) || (editMode && onUpdateSectionDataField && custom.ctaLabel)) && (
                <a
                  href={editMode ? undefined : ctaHref}
                  onClick={editMode ? (e) => e.preventDefault() : undefined}
                  target={!editMode && ctaHref?.startsWith('http') ? '_blank' : undefined}
                  rel={!editMode && ctaHref?.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="h-10 px-5 text-xs font-semibold inline-flex items-center gap-2"
                  style={{ backgroundColor: 'var(--pf-accent)', color: 'var(--pf-accent-fg)', borderRadius: 'var(--pf-radius-sm)' }}
                >
                  <InlineEditableText
                    as="span"
                    value={custom.ctaLabel || ''}
                    editable={Boolean(editMode && onUpdateSectionDataField)}
                    placeholder="Texte du bouton"
                    onCommit={editMode && onUpdateSectionDataField ? (val) => onUpdateSectionDataField(section.id, { ctaLabel: val }) : undefined}
                  />
                  <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          );
        })()}

        {/* Custom & Fallback Free Blocks */}
        {(section.type === 'custom' ||
          section.type === 'about' ||
          section.type === 'stats' ||
          section.type === 'services' ||
          section.type === 'projects' ||
          section.type === 'experience' ||
          section.type === 'skills' ||
          section.type === 'team' ||
          section.type === 'testimonials') && (() => {
          const ctaUrl = safeLinkHref(custom.ctaUrl);
          const directImg = safeMediaSrc(custom.imageUrl);
          const imgObj = custom.imageId ? data.galleryImages.find((g) => g.id === custom.imageId) : null;
          const heroImgSrc = directImg || imgObj?.url || '';
          const skipItems =
            section.layout === 'timeline' ||
            section.layout === 'process' ||
            section.layout === 'gallery' ||
            section.layout === 'marquee' ||
            section.layout === 'comparison' ||
            section.layout === 'bento';

          const isSplit = section.layout === 'split' && Boolean(heroImgSrc);
          return (
            <div className="space-y-6">
              {isSplit ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                  <div className="space-y-5">
                    {(custom.body || (editMode && onUpdateSectionField)) && (
                      <InlineEditableText
                        as="p"
                        value={custom.body || ''}
                        editable={Boolean(editMode && onUpdateSectionField)}
                        multiline
                        placeholder="Rédigez le contenu de cette section…"
                        className="text-[15px] leading-relaxed whitespace-pre-line"
                        style={{ color: 'var(--pf-muted)' }}
                        onCommit={editMode && onUpdateSectionField ? (val) => onUpdateSectionField(section.id, 'body', val) : undefined}
                      />
                    )}
                    {Array.isArray(custom.bullets) && custom.bullets.length > 0 && (
                      <ul className="space-y-2.5">
                        {custom.bullets.map((b, bi) => (
                          <li key={bi} className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--pf-text)' }}>
                            <Check size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--pf-accent)' }} />
                            <InlineEditableText
                              as="span"
                              value={b}
                              editable={Boolean(editMode && onUpdateSectionDataField)}
                              placeholder="Point"
                              onCommit={
                                editMode && onUpdateSectionDataField
                                  ? (val) => {
                                      const next = [...custom.bullets!];
                                      next[bi] = val;
                                      onUpdateSectionDataField(section.id, { bullets: next });
                                    }
                                  : undefined
                              }
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className={`overflow-hidden aspect-[4/3] ${cardHover}`} style={{ borderRadius: cardRadius, border: '1px solid var(--pf-border)' }}>
                    <img src={heroImgSrc} alt={imgObj?.label || section.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                </div>
              ) : (
                <>
                  {heroImgSrc && (
                    <div className={`overflow-hidden max-w-3xl aspect-[16/9] ${cardHover}`} style={{ borderRadius: cardRadius, border: '1px solid var(--pf-border)' }}>
                      <img src={heroImgSrc} alt={imgObj?.label || section.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </div>
                  )}
                  {(custom.body || (editMode && onUpdateSectionField)) && (
                    <InlineEditableText
                      as="p"
                      value={custom.body || ''}
                      editable={Boolean(editMode && onUpdateSectionField)}
                      multiline
                      placeholder="Rédigez le contenu de cette section…"
                      className="text-[15px] leading-relaxed max-w-3xl whitespace-pre-line"
                      style={{ color: 'var(--pf-muted)' }}
                      onCommit={editMode && onUpdateSectionField ? (val) => onUpdateSectionField(section.id, 'body', val) : undefined}
                    />
                  )}
                  {Array.isArray(custom.badges) && custom.badges.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono" style={{ color: 'var(--pf-text)' }}>
                      {custom.badges.map((b, bi) => (
                        <span key={bi} className="inline-flex items-center gap-4">
                          <span>{b}</span>
                          {bi < custom.badges!.length - 1 && (
                            <span style={{ color: 'var(--pf-accent)' }} aria-hidden="true">·</span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                  {Array.isArray(custom.bullets) && custom.bullets.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl">
                      {custom.bullets.map((b, bi) => (
                        <li key={bi} className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--pf-text)' }}>
                          <Check size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--pf-accent)' }} />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}

              {Array.isArray(custom.blocks) && custom.blocks.length > 0 && (
                <CustomBlocksRenderer
                  blocks={custom.blocks}
                  cardHover={cardHover}
                  cardRadius={cardRadius}
                  galleryImages={data.galleryImages}
                  editMode={editMode}
                  onUpdateBlock={
                    editMode && onUpdateFreeBlock
                      ? (bi, patch) => onUpdateFreeBlock(section.id, bi, patch)
                      : undefined
                  }
                  onRemoveBlock={
                    editMode && onRemoveFreeBlock
                      ? (bi) => onRemoveFreeBlock(section.id, bi)
                      : undefined
                  }
                />
              )}

              {!skipItems && Array.isArray(custom.items) && custom.items.length > 0 && (
                <div className={section.layout === 'list' ? 'divide-y' : `grid ${colsCls} gap-5`} style={{ borderColor: 'var(--pf-border)' }}>
                  {custom.items.map((item, ii) => {
                    const raw = item as Record<string, unknown>;
                    const titleKey = raw.title !== undefined ? 'title' : raw.name !== undefined ? 'name' : raw.role !== undefined ? 'role' : raw.author !== undefined ? 'author' : raw.value !== undefined ? 'value' : 'title';
                    const subKey = raw.subtitle !== undefined ? 'subtitle' : raw.company !== undefined ? 'company' : raw.issuer !== undefined ? 'issuer' : raw.category !== undefined ? 'category' : raw.period !== undefined ? 'period' : raw.label !== undefined ? 'label' : 'subtitle';
                    const descKey = raw.description !== undefined ? 'description' : raw.bio !== undefined ? 'bio' : raw.quote !== undefined ? 'quote' : raw.answer !== undefined ? 'answer' : 'description';
                    const title = String(raw.title || raw.name || raw.role || raw.author || raw.value || `Élément ${ii + 1}`);
                    const subtitle = String(raw.subtitle || raw.company || raw.issuer || raw.category || raw.period || raw.label || '');
                    const desc = String(raw.description || raw.bio || raw.quote || raw.answer || '');
                    const canEditItem = Boolean(editMode && onUpdateSectionItemField);
                    if (section.layout === 'list') {
                      return (
                        <div key={String(raw.id || ii)} className="py-4 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-6">
                          {(subtitle || canEditItem) && (
                            <div className="sm:w-40 shrink-0 text-xs font-mono" style={{ color: 'var(--pf-accent)' }}>
                              <InlineEditableText
                                as="span"
                                value={subtitle}
                                editable={canEditItem}
                                placeholder="Sous-titre"
                                onCommit={canEditItem ? (val) => onUpdateSectionItemField!(section.id, ii, { [subKey]: val }) : undefined}
                              />
                            </div>
                          )}
                          <div className="space-y-1 flex-1">
                            <h3 className="text-base font-semibold" style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                              <InlineEditableText
                                as="span"
                                value={title}
                                editable={canEditItem}
                                placeholder="Titre"
                                onCommit={canEditItem ? (val) => onUpdateSectionItemField!(section.id, ii, { [titleKey]: val }) : undefined}
                              />
                            </h3>
                            {(desc || canEditItem) && (
                              <InlineEditableText
                                as="p"
                                value={desc}
                                editable={canEditItem}
                                multiline
                                placeholder="Description"
                                className="text-sm leading-relaxed"
                                style={{ color: 'var(--pf-muted)' }}
                                onCommit={canEditItem ? (val) => onUpdateSectionItemField!(section.id, ii, { [descKey]: val }) : undefined}
                              />
                            )}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <article
                        key={String(raw.id || ii)}
                        className={`p-5 space-y-2 ${cardHover}`}
                        style={{
                          backgroundColor: 'var(--pf-surface)',
                          border: '1px solid var(--pf-border)',
                          borderRadius: cardRadius,
                        }}
                      >
                        {(subtitle || canEditItem) && (
                          <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                            <InlineEditableText
                              as="span"
                              value={subtitle}
                              editable={canEditItem}
                              placeholder="Sous-titre"
                              onCommit={canEditItem ? (val) => onUpdateSectionItemField!(section.id, ii, { [subKey]: val }) : undefined}
                            />
                          </div>
                        )}
                        <h3 className="text-base font-semibold leading-snug" style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}>
                          <InlineEditableText
                            as="span"
                            value={title}
                            editable={canEditItem}
                            placeholder="Titre"
                            onCommit={canEditItem ? (val) => onUpdateSectionItemField!(section.id, ii, { [titleKey]: val }) : undefined}
                          />
                        </h3>
                        {(desc || canEditItem) && (
                          <InlineEditableText
                            as="p"
                            value={desc}
                            editable={canEditItem}
                            multiline
                            placeholder="Description"
                            className="text-sm leading-relaxed"
                            style={{ color: 'var(--pf-muted)' }}
                            onCommit={canEditItem ? (val) => onUpdateSectionItemField!(section.id, ii, { [descKey]: val }) : undefined}
                          />
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {((custom.ctaLabel && ctaUrl) || (editMode && onUpdateSectionDataField && custom.ctaLabel)) && (
                <a
                  href={editMode ? undefined : ctaUrl}
                  onClick={editMode ? (e) => e.preventDefault() : undefined}
                  target={!editMode && ctaUrl?.startsWith('http') ? '_blank' : undefined}
                  rel={!editMode && ctaUrl?.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className={`h-10 px-5 text-xs font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 ${cardHover}`}
                  style={{
                    backgroundColor: 'var(--pf-accent)',
                    color: 'var(--pf-accent-fg)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  <InlineEditableText
                    as="span"
                    value={custom.ctaLabel || ''}
                    editable={Boolean(editMode && onUpdateSectionDataField)}
                    placeholder="Texte du bouton"
                    onCommit={editMode && onUpdateSectionDataField ? (val) => onUpdateSectionDataField(section.id, { ctaLabel: val }) : undefined}
                  />
                  <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          );
        })()}
      </div>
    </section>
  );
}

export function DynamicSectionsBlock({
  sections,
  data,
  editMode,
  onSelectSection,
  onUpdateSectionField,
  onUpdateSectionDataField,
  onUpdateSectionItemField,
  onUpdateFreeBlock,
  onRemoveFreeBlock,
  containerClassName = 'max-w-6xl mx-auto px-5 sm:px-8',
}: DynamicSectionsBlockProps) {
  const visible = sections.filter((s) => s.enabled);
  if (visible.length === 0) return null;

  return (
    <div className="w-full">
      {visible.map((section) => (
        <AnimatedPortfolioSection
          key={section.id}
          section={section}
          data={data}
          editMode={editMode}
          onSelectSection={onSelectSection}
          onUpdateSectionField={onUpdateSectionField}
          onUpdateSectionDataField={onUpdateSectionDataField}
          onUpdateSectionItemField={onUpdateSectionItemField}
          onUpdateFreeBlock={onUpdateFreeBlock}
          onRemoveFreeBlock={onRemoveFreeBlock}
          containerClassName={containerClassName}
        />
      ))}
    </div>
  );
}
