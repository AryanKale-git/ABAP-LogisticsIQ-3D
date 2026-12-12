import { Boxes, Gauge, IndianRupee, Leaf, Package, Scale, Truck, Weight } from 'lucide-react';
import type { PlanResponse } from '@/engine/packing';
import { formatInr, formatInrCompact, formatKg, formatNumber, formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';

const LIMITED: Record<string, string> = {
  SPACE: 'Space',
  WEIGHT: 'Weight',
  BOTH: 'Space and weight',
  NONE: 'Neither',
};

/** KPI grid for the optimized fleet. Values are also readable as a definition list. */
export function PlanKpis({ result, active }: { result: PlanResponse; active: number }) {
  const f = result.optimized;
  const plan = f.plans[active] ?? f.plans[0];
  const units = Math.max(1, f.loadedUnits);
  const fill = (v: number) => (v >= 98 ? 'text-amber-500' : '');
  const rows = [
    {
      icon: Boxes,
      k: 'Volume fill',
      v: formatPct(f.avgVolumeFillPct),
      cls: fill(f.avgVolumeFillPct),
      bar: f.avgVolumeFillPct,
    },
    {
      icon: Weight,
      k: 'Weight fill',
      v: formatPct(f.avgWeightFillPct),
      cls: fill(f.avgWeightFillPct),
      bar: f.avgWeightFillPct,
    },
    { icon: Gauge, k: 'Limited by', v: plan ? (LIMITED[plan.kpis.limitedBy] ?? plan.kpis.limitedBy) : 'n/a' },
    { icon: Truck, k: 'Vehicles needed', v: String(f.plans.length) },
    { icon: IndianRupee, k: 'Cost per unit', v: formatInr(f.totalCostInr / units) },
    { icon: Leaf, k: 'CO₂ (trip)', v: formatKg(f.totalCo2Kg) },
    { icon: Package, k: 'Value loaded', v: formatInrCompact(f.loadedValueInr) },
    { icon: Scale, k: 'Units loaded', v: formatNumber(f.loadedUnits) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2">
      {rows.map(({ icon: Icon, k, v, cls, bar }) => (
        <div key={k} className="rounded-lg border bg-card p-2.5 transition-transform hover:-translate-y-0.5">
          <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Icon className="size-3.5 text-primary" aria-hidden="true" />
            {k}
          </dt>
          <dd className={cn('mt-1 text-base font-semibold tabular', cls)}>{v}</dd>
          {bar !== undefined && (
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, bar)}%` }} />
            </div>
          )}
        </div>
      ))}
    </dl>
  );
}
