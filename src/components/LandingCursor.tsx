import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

type CursorMode = 'default' | 'magnet' | 'label' | 'text';

const MAGNET_SELECTOR = 'a, button, [role="button"], summary';
const TEXT_INPUT_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [data-cursor="text"]';

const PRO_EASE = [0.16, 1, 0.3, 1] as const;

interface RippleItem {
  id: number;
  x: number;
  y: number;
  isDark: boolean;
}

export function LandingCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [mode, setMode] = useState<CursorMode>('default');
  const [label, setLabel] = useState('');
  const [isDark, setIsDark] = useState(false);
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const rippleIdRef = useRef(0);

  // Instant tip coordinates
  const dotX = useMotionValue(-100);
  const dotY = useMotionValue(-100);

  // Smooth trailing frame coordinates & adaptive morphing dimensions
  const frameXRaw = useMotionValue(-100);
  const frameYRaw = useMotionValue(-100);
  const frameWRaw = useMotionValue(36);
  const frameHRaw = useMotionValue(36);
  const frameRRaw = useMotionValue(999);

  // Velocity-aware subtle stretch for default free-glide feel
  const scaleXRaw = useMotionValue(1);
  const scaleYRaw = useMotionValue(1);
  const rotateRaw = useMotionValue(0);

  const frameX = useSpring(frameXRaw, { stiffness: 460, damping: 36, mass: 0.42 });
  const frameY = useSpring(frameYRaw, { stiffness: 460, damping: 36, mass: 0.42 });
  const frameW = useSpring(frameWRaw, { stiffness: 440, damping: 34, mass: 0.45 });
  const frameH = useSpring(frameHRaw, { stiffness: 440, damping: 34, mass: 0.45 });
  const frameR = useSpring(frameRRaw, { stiffness: 440, damping: 34, mass: 0.45 });

  const stretchX = useSpring(scaleXRaw, { stiffness: 360, damping: 28, mass: 0.35 });
  const stretchY = useSpring(scaleYRaw, { stiffness: 360, damping: 28, mass: 0.35 });
  const stretchAngle = useSpring(rotateRaw, { stiffness: 320, damping: 28, mass: 0.35 });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const sync = () => {
      setEnabled(finePointer.matches && !reducedMotion.matches);
    };

    sync();
    finePointer.addEventListener('change', sync);
    reducedMotion.addEventListener('change', sync);
    return () => {
      finePointer.removeEventListener('change', sync);
      reducedMotion.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const root = document.documentElement;
    root.classList.add('wemantche-custom-cursor');

    let lastMode: CursorMode = 'default';
    let lastLabel = '';
    let lastDark = false;
    let isShown = false;
    let activeMagnetEl: HTMLElement | null = null;
    let prevX = -100;
    let prevY = -100;
    let prevTime = performance.now();
    let relaxTimer: number | null = null;

    const setModeSafe = (next: CursorMode) => {
      if (next !== lastMode) {
        lastMode = next;
        setMode(next);
      }
    };

    const setLabelSafe = (next: string) => {
      if (next !== lastLabel) {
        lastLabel = next;
        setLabel(next);
      }
    };

    const resetStretch = () => {
      scaleXRaw.set(1);
      scaleYRaw.set(1);
    };

    const positionMagnetFrame = (el: HTMLElement, cursorX: number, cursorY: number) => {
      const rect = el.getBoundingClientRect();
      const pad = 5;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      // Subtle living pull (12%) toward exact mouse tip inside the element
      const offsetX = Math.max(-8, Math.min(8, (cursorX - cx) * 0.12));
      const offsetY = Math.max(-6, Math.min(6, (cursorY - cy) * 0.12));

      const computed = window.getComputedStyle(el);
      const parsedRadius = parseFloat(computed.borderTopLeftRadius) || 12;
      const maxRadius = (rect.height + pad * 2) / 2;

      frameXRaw.set(cx + offsetX);
      frameYRaw.set(cy + offsetY);
      frameWRaw.set(rect.width + pad * 2);
      frameHRaw.set(rect.height + pad * 2);
      frameRRaw.set(Math.min(parsedRadius + pad * 0.65, maxRadius));
      resetStretch();
    };

    const updateTargetState = (
      target: EventTarget | null,
      clientX: number,
      clientY: number
    ) => {
      if (!(target instanceof Element)) return;

      const darkSurface = Boolean(target.closest('[data-cursor-theme="dark"]'));
      if (darkSurface !== lastDark) {
        lastDark = darkSurface;
        setIsDark(darkSurface);
      }

      if (target.closest(TEXT_INPUT_SELECTOR)) {
        activeMagnetEl = null;
        setModeSafe('text');
        setLabelSafe('');
        resetStretch();
        return;
      }

      const labelEl = target.closest<HTMLElement>('[data-cursor]');
      const customLabel = labelEl?.dataset.cursor?.trim() ?? '';
      if (customLabel && customLabel !== 'text') {
        activeMagnetEl = null;
        setModeSafe('label');
        setLabelSafe(customLabel);
        frameXRaw.set(clientX);
        frameYRaw.set(clientY);
        frameWRaw.set(0);
        frameHRaw.set(0);
        frameRRaw.set(999);
        resetStretch();
        return;
      }

      const magnetCandidate = target.closest<HTMLElement>(MAGNET_SELECTOR);
      if (magnetCandidate) {
        const rect = magnetCandidate.getBoundingClientRect();
        const isCompactControl =
          rect.width > 12 &&
          rect.height > 12 &&
          rect.width <= 340 &&
          rect.height <= 96;

        if (isCompactControl) {
          activeMagnetEl = magnetCandidate;
          setModeSafe('magnet');
          setLabelSafe('');
          positionMagnetFrame(magnetCandidate, clientX, clientY);
          return;
        }
      }

      activeMagnetEl = null;
      setModeSafe('default');
      setLabelSafe('');
      frameXRaw.set(clientX);
      frameYRaw.set(clientY);
      frameWRaw.set(34);
      frameHRaw.set(34);
      frameRRaw.set(999);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;

      const x = e.clientX;
      const y = e.clientY;
      const now = performance.now();
      const dt = Math.max(8, now - prevTime);

      dotX.set(x);
      dotY.set(y);

      if (!isShown) {
        isShown = true;
        setVisible(true);
        frameXRaw.set(x);
        frameYRaw.set(y);
      }

      updateTargetState(e.target, x, y);

      if (lastMode === 'default') {
        const dx = x - prevX;
        const dy = y - prevY;
        const dist = Math.hypot(dx, dy);
        const speed = dist / dt; // px/ms

        if (speed > 0.25 && dist > 1) {
          const factor = Math.min(0.22, speed * 0.085);
          const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
          scaleXRaw.set(1 + factor);
          scaleYRaw.set(1 - factor * 0.6);
          rotateRaw.set(angleDeg);

          if (relaxTimer !== null) window.clearTimeout(relaxTimer);
          relaxTimer = window.setTimeout(resetStretch, 90);
        }
      }

      prevX = x;
      prevY = y;
      prevTime = now;
    };

    const onScroll = () => {
      if (activeMagnetEl && lastMode === 'magnet') {
        const x = dotX.get();
        const y = dotY.get();
        const rect = activeMagnetEl.getBoundingClientRect();
        const inside =
          x >= rect.left - 8 &&
          x <= rect.right + 8 &&
          y >= rect.top - 8 &&
          y <= rect.bottom + 8;
        if (inside) {
          positionMagnetFrame(activeMagnetEl, x, y);
        } else {
          activeMagnetEl = null;
          setModeSafe('default');
          frameXRaw.set(x);
          frameYRaw.set(y);
          frameWRaw.set(34);
          frameHRaw.set(34);
          frameRRaw.set(999);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      setPressed(true);

      const id = ++rippleIdRef.current;
      const darkAtClick =
        e.target instanceof Element &&
        Boolean(e.target.closest('[data-cursor-theme="dark"]'));
      setRipples((prev) => [
        ...prev.slice(-2),
        { id, x: e.clientX, y: e.clientY, isDark: darkAtClick },
      ]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 480);
    };

    const onPointerUp = () => setPressed(false);

    const onPointerLeave = () => {
      isShown = false;
      activeMagnetEl = null;
      setVisible(false);
      setPressed(false);
    };

    const onPointerEnter = () => {
      isShown = true;
      setVisible(true);
    };

    const onBlur = () => {
      isShown = false;
      activeMagnetEl = null;
      setVisible(false);
      setPressed(false);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('blur', onBlur);
    root.addEventListener('pointerleave', onPointerLeave);
    root.addEventListener('pointerenter', onPointerEnter);

    return () => {
      if (relaxTimer !== null) window.clearTimeout(relaxTimer);
      root.classList.remove('wemantche-custom-cursor');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('blur', onBlur);
      root.removeEventListener('pointerleave', onPointerLeave);
      root.removeEventListener('pointerenter', onPointerEnter);
    };
  }, [
    enabled,
    dotX,
    dotY,
    frameXRaw,
    frameYRaw,
    frameWRaw,
    frameHRaw,
    frameRRaw,
    scaleXRaw,
    scaleYRaw,
    rotateRaw,
  ]);

  if (!enabled) return null;

  const isHidden = !visible || mode === 'text';
  const isMagnet = mode === 'magnet';
  const isLabel = mode === 'label' && label.length > 0;

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    >
      {/* Subtle Click Pulse Ripple */}
      <AnimatePresence>
        {ripples.map((ripple) => (
          <motion.span
            key={ripple.id}
            initial={{ opacity: 0.45, scale: 0.35 }}
            animate={{ opacity: 0, scale: 1.8 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.44, ease: PRO_EASE }}
            style={{
              left: ripple.x,
              top: ripple.y,
              borderColor: ripple.isDark
                ? 'rgba(255, 255, 255, 0.72)'
                : 'rgba(11, 86, 164, 0.55)',
            }}
            className="fixed -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-[1.5px]"
          />
        ))}
      </AnimatePresence>

      {/* Adaptive Magnetic Reticle / Velocity-Stretched Hairline Lens */}
      <motion.div
        style={{
          x: frameX,
          y: frameY,
        }}
        animate={{
          opacity: isHidden || isLabel ? 0 : 1,
          scale: pressed ? (isMagnet ? 0.96 : 0.84) : 1,
        }}
        transition={{ duration: 0.16, ease: PRO_EASE }}
        className="fixed top-0 left-0 will-change-transform"
      >
        <motion.div
          style={{
            width: frameW,
            height: frameH,
            borderRadius: frameR,
            scaleX: stretchX,
            scaleY: stretchY,
            rotate: stretchAngle,
          }}
          animate={{
            borderColor: isDark
              ? isMagnet
                ? 'rgba(255, 255, 255, 0.82)'
                : 'rgba(255, 255, 255, 0.55)'
              : isMagnet
                ? 'rgba(11, 86, 164, 0.55)'
                : 'rgba(11, 86, 164, 0.36)',
            backgroundColor: isDark
              ? isMagnet
                ? 'rgba(255, 255, 255, 0.10)'
                : 'rgba(255, 255, 255, 0.03)'
              : isMagnet
                ? 'rgba(11, 86, 164, 0.06)'
                : 'rgba(11, 86, 164, 0.025)',
            boxShadow: isMagnet
              ? isDark
                ? '0 0 0 1px rgba(255,255,255,0.16), 0 8px 24px -8px rgba(255,255,255,0.18)'
                : '0 0 0 1px rgba(29,78,216,0.08), 0 8px 22px -10px rgba(11,86,164,0.22)'
              : '0 0 0 0 rgba(0,0,0,0)',
          }}
          transition={{ duration: 0.18, ease: PRO_EASE }}
          className="-translate-x-1/2 -translate-y-1/2 border-[1.25px] backdrop-blur-[1px]"
        />
      </motion.div>

      {/* Instant Precision Glass Action Badge on Showcase Cards */}
      <motion.div
        style={{ x: dotX, y: dotY }}
        animate={{
          opacity: isHidden || !isLabel ? 0 : 1,
          scale: pressed ? 0.92 : isLabel ? 1 : 0.78,
        }}
        transition={{ duration: 0.18, ease: PRO_EASE }}
        className="fixed top-0 left-0 will-change-transform"
      >
        <div
          className={`-translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 h-[30px] pl-3.5 pr-2.5 rounded-full text-[11px] font-semibold tracking-[0.01em] whitespace-nowrap border backdrop-blur-md shadow-[0_14px_34px_-8px_rgba(5,10,56,0.34)] transition-colors duration-150 ${
            isDark
              ? 'bg-white/95 border-white/80 text-[#050A38]'
              : 'bg-[#050A38]/92 border-white/15 text-white'
          }`}
        >
          <span>{label}</span>
          <span
            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
              isDark
                ? 'bg-[#E7F0FF] text-[#0B56A4]'
                : 'bg-white/15 text-[#93C5FD]'
            }`}
          >
            <ArrowUpRight size={11} strokeWidth={2.6} />
          </span>
        </div>
      </motion.div>

      {/* Instant Precision Core Tip Dot */}
      <motion.div
        style={{ x: dotX, y: dotY }}
        animate={{
          opacity: isHidden || isLabel ? 0 : isMagnet ? 0.85 : 1,
          scale: pressed ? 0.6 : isMagnet ? 0.58 : 1,
        }}
        transition={{ duration: 0.12, ease: PRO_EASE }}
        className="fixed top-0 left-0 will-change-transform"
      >
        <div
          className={`-translate-x-1/2 -translate-y-1/2 w-[6px] h-[6px] rounded-full transition-colors duration-150 ${
            isDark
              ? 'bg-white shadow-[0_0_0_1.5px_rgba(5,10,56,0.35),0_0_10px_rgba(255,255,255,0.45)]'
              : 'bg-[#0B56A4] shadow-[0_0_0_1.5px_rgba(255,255,255,0.75)]'
          }`}
        />
      </motion.div>
    </div>
  );
}
