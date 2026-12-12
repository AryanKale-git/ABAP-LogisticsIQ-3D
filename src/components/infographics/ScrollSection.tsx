import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/** One Learn-page chapter that fades and rises into view as it scrolls in (static under reduced motion). */
export function ScrollSection({
  n,
  id,
  title,
  lead,
  children,
}: {
  n: number;
  id: string;
  title: string;
  lead: ReactNode;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-20 rounded-xl border bg-card p-5"
      initial={reduced ? false : { opacity: 0, y: 28 }}
      whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      <div className="flex items-baseline gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary tabular">
          {n}
        </span>
        <div>
          <h3 id={`${id}-title`} className="text-lg font-semibold">
            {title}
          </h3>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">{lead}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </motion.section>
  );
}
