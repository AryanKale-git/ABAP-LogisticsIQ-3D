import { animate } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface Props {
  value: number;
  format?: (v: number) => string;
  durationS?: number;
  className?: string;
}

/** Counts up from 0 to `value`. Renders the final value immediately under reduced motion. */
export function AnimatedCounter({
  value,
  format = (v) => Math.round(v).toString(),
  durationS = 1.2,
  className,
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced) {
      el.textContent = format(value);
      return;
    }
    const controls = animate(0, value, {
      duration: durationS,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = format(v);
      },
    });
    // Background tabs throttle requestAnimationFrame; never leave a half-counted number on screen.
    const settle = window.setTimeout(
      () => {
        controls.stop();
        el.textContent = format(value);
      },
      durationS * 1000 + 400,
    );
    return () => {
      controls.stop();
      window.clearTimeout(settle);
    };
  }, [value, format, durationS, reduced]);

  return (
    <span ref={ref} className={className}>
      {format(reduced ? value : 0)}
    </span>
  );
}
