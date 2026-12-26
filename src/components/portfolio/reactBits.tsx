import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';

/* -------------------------------------------------------------------------- */
/* SplitBlurText (React Bits BlurText / SplitText inspired)                   */
/* -------------------------------------------------------------------------- */

interface SplitBlurTextProps {
  text: string;
  className?: string;
  style?: React.CSSProperties;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  delay?: number;
  immediate?: boolean;
}

export function SplitBlurText({
  text,
  className = '',
  style,
  as = 'h2',
  delay = 0,
  immediate = false,
}: SplitBlurTextProps) {
  const prefersReduced = useReducedMotion();
  const words = useMemo(() => (text || '').trim().split(/\s+/).filter(Boolean), [text]);
  const Tag = as;

  if (prefersReduced || words.length === 0) {
    return (
      <Tag className={className} style={style}>
        {text}
      </Tag>
    );
  }

  return (
    <Tag className={className} style={style} aria-label={text}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <motion.span
            className="inline-block will-change-transform"
            initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
            {...(immediate
              ? { animate: { opacity: 1, y: 0, filter: 'blur(0px)' } }
              : {
                  whileInView: { opacity: 1, y: 0, filter: 'blur(0px)' },
                  viewport: { once: true, amount: 0.1 },
                })}
            transition={{
              duration: 0.48,
              delay: delay + Math.min(idx * 0.038, 0.38),
              ease: [0.22, 1, 0.36, 1],
            }}
            aria-hidden="true"
          >
            {word}
          </motion.span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Tag>
  );
}

/* -------------------------------------------------------------------------- */
/* ShinyText (React Bits ShinyText inspired)                                  */
/* -------------------------------------------------------------------------- */

export function ShinyText({
  children,
  className = '',
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <span
      className={`${prefersReduced ? '' : 'pf-rb-shiny'} ${className}`}
      style={style}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* DecryptedText (React Bits DecryptedText inspired, subtle & crisp)          */
/* -------------------------------------------------------------------------- */

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_-';

export function DecryptedText({
  text,
  className = '',
  style,
  durationMs = 520,
}: {
  text: string;
  className?: string;
  style?: React.CSSProperties;
  durationMs?: number;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (prefersReduced || !inView || !text) {
      setDisplay(text);
      return;
    }
    let frame = 0;
    const totalFrames = Math.max(10, Math.round(durationMs / 28));
    let rafId = 0;
    let lastTick = 0;

    const step = (now: number) => {
      if (now - lastTick < 26) {
        rafId = requestAnimationFrame(step);
        return;
      }
      lastTick = now;
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      const revealed = Math.floor(progress * text.length);

      let next = '';
      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (ch === ' ' || ch === '·' || ch === '/' || ch === '-' || i < revealed) {
          next += ch;
        } else {
          next += GLYPHS[(frame + i * 7) % GLYPHS.length];
        }
      }
      setDisplay(next);

      if (frame < totalFrames) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(text);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [text, inView, prefersReduced, durationMs]);

  return (
    <span ref={ref} className={className} style={style} aria-label={text}>
      <span aria-hidden="true">{display}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* CountUpMetric (React Bits CountUp inspired)                                */
/* -------------------------------------------------------------------------- */

function parseNumericMetric(raw: string): {
  prefix: string;
  target: number;
  decimals: number;
  suffix: string;
  hasSpaceSep: boolean;
} | null {
  const cleaned = String(raw || '').trim();
  const match = cleaned.match(/^([^\d\-+]*)([+\-]?\d[\d\s,.]*)(.*)$/);
  if (!match) return null;
  const prefix = match[1] || '';
  const numRaw = match[2] || '';
  const suffix = match[3] || '';
  const hasSpaceSep = /\s/.test(numRaw);
  const normalized = numRaw.replace(/\s/g, '').replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  const decMatch = normalized.match(/\.(\d+)/);
  return {
    prefix,
    target: num,
    decimals: decMatch ? decMatch[1].length : 0,
    suffix,
    hasSpaceSep,
  };
}

export function CountUpMetric({
  value,
  className = '',
  style,
  durationMs = 950,
}: {
  value: string;
  className?: string;
  style?: React.CSSProperties;
  durationMs?: number;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const parsed = useMemo(() => parseNumericMetric(value), [value]);
  const [formatted, setFormatted] = useState(value);

  useEffect(() => {
    if (!parsed || prefersReduced || !inView) {
      setFormatted(value);
      return;
    }
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = parsed.target * eased;
      let numStr =
        parsed.decimals > 0
          ? current.toFixed(parsed.decimals).replace('.', ',')
          : String(Math.round(current));
      if (parsed.hasSpaceSep && Math.abs(current) >= 1000) {
        const [intPart, decPart] = numStr.split(',');
        const spaced = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        numStr = decPart ? `${spaced},${decPart}` : spaced;
      }
      setFormatted(`${parsed.prefix}${numStr}${parsed.suffix}`);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setFormatted(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, parsed, prefersReduced, inView, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`} style={style}>
      {formatted}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* SpotlightCard (React Bits SpotlightCard inspired)                          */
/* -------------------------------------------------------------------------- */

interface SpotlightCardProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
  as?: 'div' | 'article' | 'blockquote' | 'button';
  spotlightColor?: string;
  spotlightOpacity?: number;
}

export function SpotlightCard({
  children,
  as = 'div',
  className = '',
  style,
  spotlightColor = 'var(--pf-accent)',
  spotlightOpacity = 0.14,
  onMouseMove,
  onMouseLeave,
  ...rest
}: SpotlightCardProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (!prefersReduced && ref.current) {
        const rect = ref.current.getBoundingClientRect();
        setPos({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }
      onMouseMove?.(e);
    },
    [prefersReduced, onMouseMove]
  );

  const handleLeave = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      setPos((prev) => ({ ...prev, active: false }));
      onMouseLeave?.(e);
    },
    [onMouseLeave]
  );

  const Tag = as as React.ElementType;

  return (
    <Tag
      ref={ref}
      className={`relative overflow-hidden ${className}`}
      style={style}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      {...rest}
    >
      {!prefersReduced && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: pos.active ? 1 : 0,
            background: `radial-gradient(380px circle at ${pos.x}px ${pos.y}px, color-mix(in srgb, ${spotlightColor} ${Math.round(
              spotlightOpacity * 100
            )}%, transparent), transparent 62%)`,
          }}
        />
      )}
      <div className="relative z-10 h-full w-full flex flex-col">{children}</div>
    </Tag>
  );
}

/* -------------------------------------------------------------------------- */
/* TiltedCard (React Bits TiltedCard inspired, gentle 3D tilt)                */
/* -------------------------------------------------------------------------- */

export function TiltedCard({
  children,
  className = '',
  style,
  maxTiltDeg = 5,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  maxTiltDeg?: number;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || !ref.current) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * maxTiltDeg * 2).toFixed(2)),
      ry: Number((px * maxTiltDeg * 2).toFixed(2)),
      active: true,
    });
  };

  const handleLeave = () => setTilt({ rx: 0, ry: 0, active: false });

  return (
    <div
      ref={ref}
      className={className}
      style={{
        ...style,
        transform:
          prefersReduced
            ? undefined
            : `perspective(960px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.active ? 1.01 : 1})`,
        transition: tilt.active
          ? 'transform 120ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
      }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* MagneticButton (React Bits Magnet inspired)                                */
/* -------------------------------------------------------------------------- */

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
}

export function MagneticButton({
  children,
  strength = 0.22,
  className = '',
  style,
  onMouseMove,
  onMouseLeave,
  ...rest
}: MagneticButtonProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!prefersReduced && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
      setOffset({
        x: Math.max(-10, Math.min(10, dx)),
        y: Math.max(-6, Math.min(6, dy)),
      });
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    setOffset({ x: 0, y: 0 });
    onMouseLeave?.(e);
  };

  return (
    <button
      ref={ref}
      className={className}
      style={{
        ...style,
        transform: prefersReduced ? undefined : `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease'
            : 'transform 80ms linear, opacity 180ms ease',
      }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      {...rest}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* PortfolioMarqueeRibbon (Infinite horizontal ticker, pauses on hover)       */
/* -------------------------------------------------------------------------- */

export function PortfolioMarqueeRibbon({
  items,
  separator = '◆',
  durationSec = 28,
  className = '',
  style,
  itemClassName = 'text-xs font-mono uppercase tracking-[0.16em]',
}: {
  items: string[];
  separator?: string;
  durationSec?: number;
  className?: string;
  style?: React.CSSProperties;
  itemClassName?: string;
}) {
  const clean = useMemo(() => items.map((s) => String(s || '').trim()).filter(Boolean), [items]);
  if (clean.length === 0) return null;
  const repeated = [...clean, ...clean, ...clean, ...clean];

  return (
    <div
      className={`w-full overflow-hidden pf-marquee-viewport ${className}`}
      style={{
        ...style,
        ['--pf-marquee-duration' as string]: `${durationSec}s`,
      }}
      aria-label={clean.join(', ')}
    >
      <div className="pf-marquee-track items-center gap-10 py-3.5">
        {repeated.map((label, idx) => (
          <span
            key={`${label}-${idx}`}
            className={`inline-flex items-center gap-10 whitespace-nowrap shrink-0 ${itemClassName}`}
            style={{ color: 'var(--pf-muted)' }}
          >
            <span>{label}</span>
            <span className="text-[10px]" style={{ color: 'var(--pf-accent)' }} aria-hidden="true">
              {separator}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ProjectCoverFallback (Zero-broken-image typographic editorial cover)       */
/* -------------------------------------------------------------------------- */

export function ProjectCoverFallback({
  title,
  category,
  index,
  compact = false,
}: {
  title: string;
  category?: string;
  index: number;
  compact?: boolean;
}) {
  const idxLabel = String(index + 1).padStart(2, '0');
  return (
    <div
      className={`${compact ? 'aspect-[16/9]' : 'aspect-[16/10]'} relative overflow-hidden flex flex-col justify-between p-5 sm:p-6`}
      style={{
        backgroundColor: 'var(--pf-bg)',
        backgroundImage: `radial-gradient(ellipse at ${index % 2 === 0 ? '85% 15%' : '15% 85%'}, color-mix(in srgb, var(--pf-accent) 20%, transparent), transparent 62%), linear-gradient(135deg, var(--pf-surface), var(--pf-bg))`,
        borderBottom: '1px solid var(--pf-border)',
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 pf-bg-grid opacity-[0.06]"
        style={{ color: 'var(--pf-text)' }}
        aria-hidden="true"
      />
      <div className="relative z-10 flex items-center justify-between text-[11px] font-mono tabular-nums">
        <span style={{ color: 'var(--pf-accent)' }}>{idxLabel}</span>
        {category && (
          <span className="truncate max-w-[70%]" style={{ color: 'var(--pf-muted)' }}>
            {category}
          </span>
        )}
      </div>
      <div className="relative z-10 space-y-1">
        <div
          className={`${compact ? 'text-xl' : 'text-2xl sm:text-3xl'} font-bold leading-tight tracking-tight line-clamp-2`}
          style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
        >
          {title}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* PortfolioDotMask (Subtle architectural dot/grid hero backdrop)             */
/* -------------------------------------------------------------------------- */

export function PortfolioDotMask({
  mode = 'dots',
  opacity = 0.22,
}: {
  mode?: 'dots' | 'grid';
  opacity?: number;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${mode === 'grid' ? 'pf-bg-grid' : 'pf-bg-dots'}`}
      style={{
        opacity,
        color: mode === 'grid' ? 'var(--pf-border)' : 'var(--pf-accent)',
        maskImage: 'radial-gradient(ellipse 80% 72% at 62% 45%, black 35%, transparent 100%)',
        WebkitMaskImage: 'radial-gradient(ellipse 80% 72% at 62% 45%, black 35%, transparent 100%)',
      }}
    />
  );
}
