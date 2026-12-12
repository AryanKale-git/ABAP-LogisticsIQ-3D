import { AnimatePresence, motion } from 'framer-motion';
import { CircleCheck, DoorOpen, Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import type { Alert } from '@/engine/coldchain/trip';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { clockLabel } from '@/hooks/useSimClock';
import { cn } from '@/lib/utils';

const STYLE = {
  info: { icon: Info, cls: 'border-border', label: 'Info' },
  warning: { icon: TriangleAlert, cls: 'border-amber-500/40 bg-amber-500/10', label: 'Warning' },
  danger: { icon: OctagonAlert, cls: 'border-red-500/50 bg-red-500/10', label: 'Alert' },
  ok: { icon: CircleCheck, cls: 'border-primary/30 bg-primary/5', label: 'Resolved' },
} as const;

/** Alert feed up to the simulated time, newest first. */
export function ExcursionFeed({ alerts, now }: { alerts: Alert[]; now: number }) {
  const reduced = useReducedMotion();
  const shown = alerts.filter((a) => a.t <= now).reverse();
  return (
    <ol
      className="max-h-[360px] space-y-1.5 overflow-auto pr-1 text-xs"
      aria-label="Alert feed"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {shown.map((a) => {
          const s = STYLE[a.level];
          const Icon = /doors opened/.test(a.text) ? DoorOpen : s.icon;
          return (
            <motion.li
              key={`${a.t}-${a.level}-${a.text}`}
              layout={!reduced}
              initial={reduced ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn('flex gap-2 rounded-md border p-2', s.cls)}
            >
              <Icon
                className={cn(
                  'mt-px size-3.5 shrink-0',
                  a.level === 'danger'
                    ? 'text-red-500'
                    : a.level === 'warning'
                      ? 'text-amber-500'
                      : a.level === 'ok'
                        ? 'text-primary'
                        : 'text-muted-foreground',
                )}
                aria-hidden="true"
              />
              <span className="flex-1">
                <span className="sr-only">{s.label}: </span>
                {a.text}
              </span>
              <time className="shrink-0 text-muted-foreground tabular">{clockLabel(a.t)}</time>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
}
