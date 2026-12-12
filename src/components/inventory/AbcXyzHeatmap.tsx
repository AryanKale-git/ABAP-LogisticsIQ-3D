import { motion } from 'framer-motion';
import { ABC_XYZ_ADVICE, type Abc, type SkuRow, type Xyz } from '@/engine/inventory';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatInrCompact } from '@/lib/format';
import { cn } from '@/lib/utils';

const ABC: Abc[] = ['A', 'B', 'C'];
const XYZ: Xyz[] = ['X', 'Y', 'Z'];
const XYZ_LABEL: Record<Xyz, string> = { X: 'X steady', Y: 'Y variable', Z: 'Z erratic' };
const ABC_LABEL: Record<Abc, string> = { A: 'A high value', B: 'B', C: 'C low value' };

interface Props {
  rows: SkuRow[];
  active: string | null;
  onPick: (cell: string | null) => void;
}

/**
 * 3 × 3 ABC/XYZ matrix. Cell shade = share of consumption value; the number is the SKU count.
 * Each cell is a button that filters the stock table.
 */
export function AbcXyzHeatmap({ rows, active, onPick }: Props) {
  const reduced = useReducedMotion();
  const total = rows.reduce((a, r) => a + r.consumptionValue, 0) || 1;
  const cells = new Map<string, { n: number; value: number }>();
  for (const r of rows) {
    const k = r.abc + r.xyz;
    const c = cells.get(k) ?? { n: 0, value: 0 };
    cells.set(k, { n: c.n + 1, value: c.value + r.consumptionValue });
  }
  const advice = active ? ABC_XYZ_ADVICE[active as keyof typeof ABC_XYZ_ADVICE] : null;

  return (
    <div>
      <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] gap-1.5 text-xs">
        <span />
        {XYZ.map((x) => (
          <span key={x} className="pb-1 text-center text-muted-foreground">
            {XYZ_LABEL[x]}
          </span>
        ))}
        {ABC.map((a, ai) => (
          <div key={a} className="contents">
            <span className="flex items-center pr-1 text-muted-foreground">{ABC_LABEL[a]}</span>
            {XYZ.map((x, xi) => {
              const k = a + x;
              const c = cells.get(k) ?? { n: 0, value: 0 };
              const share = c.value / total;
              const on = active === k;
              return (
                <motion.button
                  key={k}
                  type="button"
                  initial={reduced ? false : { opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: (ai * 3 + xi) * 0.05, duration: 0.35 }}
                  onClick={() => onPick(on ? null : k)}
                  aria-pressed={on}
                  aria-label={`${k}: ${c.n} SKUs, ${Math.round(share * 100)}% of consumption value`}
                  className={cn(
                    'relative h-16 rounded-lg border text-left transition-shadow hover:ring-2 hover:ring-primary/40',
                    on && 'ring-2 ring-primary',
                  )}
                  style={{
                    background: `color-mix(in oklch, var(--primary) ${Math.round(8 + Math.sqrt(share) * 80)}%, var(--card))`,
                  }}
                >
                  <span className="absolute top-1.5 left-2 font-semibold">{k}</span>
                  <span className="absolute right-2 bottom-1.5 text-right leading-tight">
                    <span className="block text-base font-semibold tabular">{c.n}</span>
                    <span className="block text-[10px] tabular">{Math.round(share * 100)}% value</span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mt-2 min-h-8 text-xs text-muted-foreground">
        {advice ? (
          <>
            <span className="font-medium text-foreground">{active}:</span> {advice} Click again to clear the filter.
          </>
        ) : (
          <>
            Shade = share of 90-day consumption value ({formatInrCompact(total)} in total). Click a cell to filter
            the table.
          </>
        )}
      </p>
    </div>
  );
}
