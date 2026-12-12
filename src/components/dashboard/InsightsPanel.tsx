import { motion } from 'framer-motion';
import type { Info } from 'lucide-react';
import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Insight, InsightSeverity } from '@/engine/insights';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';

const STYLE: Record<InsightSeverity, { Icon: typeof Info; cls: string; sr: string }> = {
  danger: { Icon: XCircle, cls: 'text-destructive border-destructive/40', sr: 'Urgent' },
  warning: { Icon: AlertTriangle, cls: 'text-warning border-warning/40', sr: 'Warning' },
  info: { Icon: Sparkles, cls: 'text-primary border-primary/40', sr: 'Opportunity' },
  ok: { Icon: CheckCircle2, cls: 'text-success border-success/30', sr: 'Good news' },
};

/** Smart insights: rules and statistics over shipments, sensors, stock and KPIs. Not AI. */
export function InsightsPanel({ insights }: { insights: Insight[] }) {
  const reduced = useReducedMotion();
  return (
    <ul className="space-y-2" aria-label="Smart insights">
      {insights.map((i, n) => {
        const s = STYLE[i.severity];
        return (
          <motion.li
            key={i.id}
            initial={reduced ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + n * 0.06, duration: 0.35 }}
          >
            <Link
              to={i.route}
              className={cn('flex gap-2 rounded-lg border bg-background/40 p-2.5 text-xs transition-colors hover:bg-muted/50', s.cls)}
            >
              <s.Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="text-foreground">
                <span className="sr-only">{s.sr}: </span>
                {i.text}
              </span>
            </Link>
          </motion.li>
        );
      })}
    </ul>
  );
}
