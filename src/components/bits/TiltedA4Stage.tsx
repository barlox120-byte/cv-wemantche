import React, { useRef } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';

interface TiltedA4StageProps {
  children: React.ReactNode;
  enabled?: boolean;
  className?: string;
}

export function TiltedA4Stage({
  children,
  enabled = true,
  className = '',
}: TiltedA4StageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const active = enabled && !shouldReduceMotion;

  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);

  const springX = useSpring(rotateX, { stiffness: 220, damping: 24, mass: 0.6 });
  const springY = useSpring(rotateY, { stiffness: 220, damping: 24, mass: 0.6 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!active || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const offsetX = (e.clientX - rect.left) / rect.width - 0.5;
    const offsetY = (e.clientY - rect.top) / rect.height - 0.5;

    rotateX.set(-offsetY * 6);
    rotateY.set(offsetX * 6);
  };

  const handleMouseLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`[perspective:1100px] ${className}`}
    >
      <motion.div
        style={
          active
            ? {
                rotateX: springX,
                rotateY: springY,
                transformStyle: 'preserve-3d',
              }
            : undefined
        }
        className="w-full flex justify-center"
      >
        {children}
      </motion.div>
    </div>
  );
}
