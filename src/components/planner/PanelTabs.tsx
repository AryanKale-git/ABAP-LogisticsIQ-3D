import { motion } from 'framer-motion';
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';

export interface TabDef<T extends string> {
  id: T;
  label: string;
  badge?: string | number;
}

interface Props<T extends string> {
  tabs: TabDef<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  children: ReactNode;
}

/** Accessible tab strip (arrow keys, Home/End) with an animated underline. */
export function PanelTabs<T extends string>({ tabs, value, onChange, label, children }: Props<T>) {
  const base = useId();
  const reduced = useReducedMotion();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = tabs.length;
    const to =
      e.key === 'ArrowRight'
        ? (i + 1) % n
        : e.key === 'ArrowLeft'
          ? (i - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : -1;
    if (to < 0) return;
    e.preventDefault();
    onChange(tabs[to]!.id);
    refs.current[to]?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label={label} className="flex border-b">
        {tabs.map((t, i) => {
          const on = t.id === value;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              id={`${base}-tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={on}
              aria-controls={`${base}-panel`}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                'relative flex-1 px-1 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground',
                on && 'text-foreground',
              )}
            >
              {t.label}
              {t.badge !== undefined && (
                <span className="ml-1 rounded bg-muted px-1 text-[10px] tabular">{t.badge}</span>
              )}
              {on && (
                <motion.span
                  layoutId={`${base}-underline`}
                  transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }}
                  className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>
      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${value}`} className="pt-3">
        {children}
      </div>
    </div>
  );
}
