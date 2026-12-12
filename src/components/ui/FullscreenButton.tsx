import { Maximize2, Minimize2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { cn } from '@/lib/utils';

/**
 * Toggles full screen for the referenced element. Give that element the `fs-root` class and mark the part
 * that should fill the screen with `data-fs-grow` (see globals.css). When the browser refuses real full
 * screen (for example inside an embedded preview), the element instead fills the window (`fs-fallback`).
 */
export function FullscreenButton({ target, className }: { target: RefObject<HTMLElement | null>; className?: string }) {
  const [native, setNative] = useState(false);
  const [fallback, setFallback] = useState(false);
  const on = native || fallback;

  useEffect(() => {
    const sync = () => setNative(!!target.current && document.fullscreenElement === target.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [target]);

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    el.classList.toggle('fs-fallback', fallback);
    // Leaflet and the 3D canvas re-measure on window resize.
    window.dispatchEvent(new Event('resize'));
    if (!fallback) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFallback(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      el.classList.remove('fs-fallback');
    };
  }, [fallback, target]);

  const toggle = () => {
    if (fallback) return setFallback(false);
    if (document.fullscreenElement) return void document.exitFullscreen();
    const el = target.current;
    if (!el) return;
    if (!document.fullscreenEnabled || !el.requestFullscreen) return setFallback(true);
    el.requestFullscreen().catch(() => setFallback(true));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={on ? 'Exit full screen' : 'Full screen'}
      aria-pressed={on}
      title={on ? 'Exit full screen (Esc)' : 'Full screen'}
      className={cn(
        'grid size-8 place-items-center rounded-md border bg-background/80 text-muted-foreground shadow-sm backdrop-blur hover:text-foreground',
        className,
      )}
    >
      {on ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
    </button>
  );
}

/** A box with a full-screen toggle in its top-right corner (3D views and maps). */
export function FullscreenFrame({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className={cn('fs-root relative', className)}>
      {children}
      <FullscreenButton target={ref} className="absolute top-2 right-2 z-[1000]" />
    </div>
  );
}
