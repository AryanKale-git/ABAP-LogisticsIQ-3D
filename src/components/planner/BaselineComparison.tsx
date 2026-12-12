import type { PlanResponse } from '@/engine/packing';
import { formatInr, formatKg, formatPct } from '@/lib/format';

/**
 * Smart plan against a manual-style baseline (fill front to back, no rotation search, no rule
 * awareness beyond stability). Bars are paired with numbers so colour is not the only signal.
 */
export function BaselineComparison({ result }: { result: PlanResponse }) {
  const { optimized: o, baseline: b, savings: s } = result;
  const rows = [
    { k: 'Vehicles', o: o.plans.length, b: b.plans.length, fmt: (n: number) => String(n) },
    { k: 'Trip cost', o: o.totalCostInr, b: b.totalCostInr, fmt: formatInr },
    { k: 'CO₂', o: o.totalCo2Kg, b: b.totalCo2Kg, fmt: formatKg },
    { k: 'Avg fill', o: o.avgVolumeFillPct, b: b.avgVolumeFillPct, fmt: (n: number) => formatPct(n) },
  ];
  const better = s.costInr > 0 || s.vehicles > 0;
  return (
    <div className="space-y-3">
      <div
        className={better ? 'rounded-lg border border-primary/40 bg-primary/10 p-3' : 'rounded-lg border p-3'}
      >
        <p className="text-xs text-muted-foreground">Smart plan saves per trip</p>
        <p className="mt-0.5 text-lg font-semibold tabular">{formatInr(Math.max(0, s.costInr))}</p>
        <p className="text-xs text-muted-foreground tabular">
          {s.vehicles > 0 ? `${s.vehicles} fewer vehicle${s.vehicles > 1 ? 's' : ''} · ` : ''}
          {formatKg(Math.max(0, s.co2Kg))} less CO₂
        </p>
      </div>
      <table className="w-full text-xs">
        <caption className="sr-only">Smart plan compared with the manual baseline</caption>
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="pb-1 text-left font-medium">
              Metric
            </th>
            <th scope="col" className="pb-1 text-right font-medium">
              Smart
            </th>
            <th scope="col" className="pb-1 text-right font-medium">
              Manual
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const max = Math.max(r.o, r.b, 1e-9);
            return (
              <tr key={r.k} className="align-top">
                <th scope="row" className="py-1 pr-2 text-left font-normal">
                  {r.k}
                  <div className="mt-1 space-y-0.5" aria-hidden="true">
                    <div className="h-1 rounded-full bg-primary" style={{ width: `${(r.o / max) * 100}%` }} />
                    <div
                      className="h-1 rounded-full bg-muted-foreground/40"
                      style={{ width: `${(r.b / max) * 100}%` }}
                    />
                  </div>
                </th>
                <td className="py-1 text-right font-semibold tabular">{r.fmt(r.o)}</td>
                <td className="py-1 text-right text-muted-foreground tabular">{r.fmt(r.b)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
