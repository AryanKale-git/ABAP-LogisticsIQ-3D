import { useState } from 'react';
import { daysBetween, fefoOrder, fefoPick, type SkuRow } from '@/engine/inventory';
import { INVENTORY_TODAY } from '@/hooks/useInventory';
import { formatDate, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ExpiryBadge } from './StockTable';

/** Batches of one SKU in FEFO order, with a pick simulation for a chosen quantity. */
export function FefoList({ row }: { row: SkuRow }) {
  const [want, setWant] = useState<{ id: string; qty: number } | null>(null);
  const qty = want?.id === row.item.id ? want.qty : Math.min(row.onHand, Math.ceil(row.avgDaily * 7));
  const pick = fefoPick(row.batches, qty, INVENTORY_TODAY);
  const picked = new Map(pick.picks.map((p) => [p.record.id, p.qty]));
  const order = fefoOrder(row.batches, INVENTORY_TODAY);
  const expired = row.batches.filter((b) => !order.includes(b));

  return (
    <div className="space-y-3 text-xs">
      <label className="flex items-center gap-2">
        <span className="text-muted-foreground">Pick quantity</span>
        <input
          type="number"
          min={0}
          value={qty}
          onChange={(e) => setWant({ id: row.item.id, qty: Math.max(0, Number(e.target.value) || 0) })}
          className="h-7 w-20 rounded-md border bg-background px-2 tabular"
        />
        <span className="text-muted-foreground">(default: 7 days of forecast)</span>
      </label>
      <ol className="space-y-1.5" aria-label={`FEFO pick order for ${row.item.sku}`}>
        {order.map((b, i) => {
          const take = picked.get(b.id) ?? 0;
          return (
            <li
              key={b.id}
              className={cn('flex items-center gap-2 rounded-lg border p-2', take > 0 && 'border-primary/50 bg-primary/5')}
            >
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-semibold tabular">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-medium tabular">
                  {b.batch} <span className="font-normal text-muted-foreground">· bin {b.bin}</span>
                </div>
                <div className="text-muted-foreground">
                  {formatNumber(b.qty)} units · expires {formatDate(b.expiry)}
                </div>
              </div>
              <ExpiryBadge days={daysBetween(INVENTORY_TODAY, b.expiry)} />
              <span className={cn('w-14 text-right tabular', take ? 'font-semibold text-primary' : 'text-muted-foreground')}>
                {take ? `pick ${formatNumber(take)}` : '-'}
              </span>
            </li>
          );
        })}
        {expired.map((b) => (
          <li key={b.id} className="flex items-center gap-2 rounded-lg border border-destructive/40 p-2 opacity-80">
            <span className="flex-1 tabular">
              {b.batch} · bin {b.bin} · {formatNumber(b.qty)} units: expired, quarantine (not pickable)
            </span>
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground">
        {pick.shortfall > 0
          ? `Short by ${formatNumber(pick.shortfall)} units: not enough unexpired stock.`
          : `Pick ${formatNumber(pick.picked)} units from ${pick.picks.length} batch${pick.picks.length === 1 ? '' : 'es'}, earliest expiry first.`}
        {row.expiryRiskQty > 0 &&
          ` At the forecast rate about ${formatNumber(row.expiryRiskQty)} units will expire before they are used.`}
      </p>
    </div>
  );
}
