import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';
import { useDemoStore } from '@/store/useDemoStore';
import { DEMO_STEPS } from './demoSteps';

function scrollToTarget(t: { heading?: string; selector?: string }, smooth: boolean) {
  const h = t.selector
    ? document.querySelector(t.selector)
    : [...document.querySelectorAll('main h2, main h3')].find((el) => el.textContent?.trim().startsWith(t.heading ?? ''));
  const target = t.selector ? h : (h?.closest('section') ?? h);
  if (!target) return;
  // Leave room for the sticky top bar.
  const top = target.getBoundingClientRect().top + window.scrollY - 72;
  window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
}

/** Caption bar and driver for the auto-playing demo tour (Demo mode button in the top bar). */
export function DemoTour() {
  const { running, index, paused, stop, go, togglePause } = useDemoStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const step = DEMO_STEPS[index];
  const entered = useRef(-1);

  // Enter a step: run its action once and move to its page.
  useEffect(() => {
    if (!running || !step || entered.current === index) return;
    entered.current = index;
    step.enter?.();
    if (pathname !== step.route) void navigate(step.route);
    if (pathname !== step.route || !step.scrolls) window.scrollTo({ top: 0 });
  }, [running, index, step, pathname, navigate]);

  useEffect(() => {
    if (!running) entered.current = -1;
  }, [running]);

  // Timed scrolls within the step and the advance to the next one.
  useEffect(() => {
    if (!running || paused || !step) return;
    const timers = (step.scrolls ?? []).map((s) => window.setTimeout(() => scrollToTarget(s, !reduced), s.at));
    timers.push(
      window.setTimeout(() => {
        if (index + 1 < DEMO_STEPS.length) go(index + 1);
        else stop();
      }, step.seconds * 1000),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [running, paused, index, step, go, stop, reduced]);

  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stop();
      else if (e.key === ' ' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, stop, togglePause]);

  if (!running || !step) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[1200] flex justify-center px-4">
      <div
        role="region"
        aria-label="Demo tour"
        className="pointer-events-auto w-full max-w-2xl overflow-hidden rounded-xl border bg-card/95 shadow-2xl backdrop-blur"
      >
        <div className="flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1" aria-live="polite">
            <div className="text-[11px] font-medium text-primary uppercase tabular">
              Demo {index + 1} / {DEMO_STEPS.length}
            </div>
            <div className="mt-0.5 font-semibold">{step.title}</div>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.caption}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <IconButton label="Previous" onClick={() => go(Math.max(0, index - 1))} disabled={index === 0}>
              <SkipBack className="size-4" />
            </IconButton>
            <IconButton label={paused ? 'Resume' : 'Pause'} onClick={togglePause}>
              {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </IconButton>
            <IconButton label="Next" onClick={() => (index + 1 < DEMO_STEPS.length ? go(index + 1) : stop())}>
              <SkipForward className="size-4" />
            </IconButton>
            <IconButton label="End demo (Esc)" onClick={stop}>
              <X className="size-4" />
            </IconButton>
          </div>
        </div>
        <div className="h-1 bg-muted">
          <div
            key={`${index}-${paused}`}
            className={cn('h-full bg-primary', !paused && 'demo-progress')}
            style={{ animationDuration: `${step.seconds}s`, width: paused ? '0%' : undefined }}
          />
        </div>
      </div>
    </div>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
    >
      {children}
    </button>
  );
}
