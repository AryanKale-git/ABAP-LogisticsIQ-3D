import { AlertTriangle, CalendarClock, PackageX } from 'lucide-react';
import type { SkuRow } from '@/engine/inventory';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Alert {
  key: string;
  itemId: string;
  severity: 'danger' | 'warning';
  icon: typeof AlertTriangle;
  text: string;
}

function buildAlerts(rows: SkuRow[]): Alert[] {
  const out: Alert[] = [];
  for (const r of rows) {
    const sku = r.item.sku;
    if (r.status === 'REORDER_NOW')
      out.push({
        key: `${sku}-now`,
        itemId: r.item.id,
        severity: 'danger',
        icon: PackageX,
        text: `${sku} is at its reorder point (${formatNumber(r.onHand)} on hand vs ROP ${formatNumber(r.reorderPoint)}). Order about ${formatNumber(r.suggestedOrder)} units; lead time ${r.leadTimeDays} days.`,
      });
    else if (r.status === 'REORDER_SOON')
      out.push({
        key: `${sku}-soon`,
        itemId: r.item.id,
        severity: 'warning',
        icon: AlertTriangle,
        text: `${sku} will hit its reorder point in ${r.daysToReorder} day${r.daysToReorder === 1 ? '' : 's'}.`,
      });
    if (r.expiryRiskQty > 0)
      out.push({
        key: `${sku}-exp`,
        itemId: r.item.id,
        severity: 'warning',
        icon: CalendarClock,
        text: `${sku}: about ${formatNumber(r.expiryRiskQty)} units will expire before use at the current demand rate. Consider moving them first or rebalancing.`,
      });
  }
  const rank = (a: Alert) => (a.severity === 'danger' ? 0 : 1);
  return out.sort((a, b) => rank(a) - rank(b));
}

/** Smart (statistics-based) alerts: reorder points from the forecast, and expiry risk under FEFO. */
export function ReorderAlerts({ rows, onSelect }: { rows: SkuRow[]; onSelect: (itemId: string) => void }) {
  const alerts = buildAlerts(rows);
  if (!alerts.length) return <p className="text-xs text-muted-foreground">No reorder or expiry alerts.</p>;
  return (
    <ul className="max-h-72 space-y-1.5 overflow-auto pr-1" aria-label="Inventory alerts">
      {alerts.map((a) => (
        <li key={a.key}>
          <button
            type="button"
            onClick={() => onSelect(a.itemId)}
            className={cn(
              'flex w-full gap-2 rounded-lg border p-2 text-left text-xs hover:bg-muted/50',
              a.severity === 'danger' ? 'border-destructive/40' : 'border-warning/40',
            )}
          >
            <a.icon
              className={cn('mt-0.5 size-3.5 shrink-0', a.severity === 'danger' ? 'text-destructive' : 'text-warning')}
              aria-hidden="true"
            />
            <span>
              <span className="sr-only">{a.severity === 'danger' ? 'Urgent: ' : 'Warning: '}</span>
              {a.text}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
