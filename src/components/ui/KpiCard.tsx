import type { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { AnimatedCounter } from './AnimatedCounter';

interface Props {
  label: string;
  value: number;
  format?: (v: number) => string;
  icon?: LucideIcon;
  hint?: string;
  index?: number;
  className?: string;
}

export function KpiCard({ label, value, format, icon: Icon, hint, index = 0, className }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4, ease: 'easeOut' }}
      className={cn(
        'rounded-xl border bg-card p-4 shadow-xs transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        {Icon && <Icon className="size-4 text-primary" aria-hidden="true" />}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight tabular">
        <AnimatedCounter value={value} format={format} />
      </div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </motion.div>
  );
}
