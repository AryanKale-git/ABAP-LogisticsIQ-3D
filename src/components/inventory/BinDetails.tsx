import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { daysBetween, type SkuRow } from '@/engine/inventory';
import { INVENTORY_TODAY } from '@/hooks/useInventory';
import { formatDate, formatNumber } from '@/lib/format';
import type { InventoryRecord } from '@/types/domain';
import { ExpiryBadge } from './StockTable';

interface Props {
  code: string;
  records: InventoryRecord[];
  byId: Map<string, SkuRow>;
  onAdd: (itemId: string, qty: number) => void;
  onShowSku: (itemId: string) => void;
}

/** Contents of the clicked bin, with "Add to load plan" per batch. */
export function BinDetails({ code, records, byId, onAdd, onShowSku }: Props) {
  if (!records.length) return <p className="text-xs text-muted-foreground">Bin {code} is empty.</p>;
  return (
    <ul className="space-y-2 text-xs">
      {records.map((r) => {
        const row = byId.get(r.itemId);
        const days = daysBetween(INVENTORY_TODAY, r.expiry);
        return (
          <li key={r.id} className="rounded-lg border p-2">
            <button type="button" className="text-left hover:underline" onClick={() => onShowSku(r.itemId)}>
              <span className="font-medium">{row?.item.sku ?? r.itemId}</span>{' '}
              <span className="text-muted-foreground">{row?.item.name}</span>
            </button>
            <div className="mt-1 flex items-center gap-2 text-muted-foreground">
              <span className="tabular">
                Batch {r.batch} · {formatNumber(r.qty)} units · exp. {formatDate(r.expiry)}
              </span>
              <ExpiryBadge days={days} />
            </div>
            <Button
              size="sm"
              variant="outline"
              className="mt-2 h-7 text-xs"
              disabled={days < 0}
              onClick={() => onAdd(r.itemId, r.qty)}
            >
              <Plus /> Add to load plan
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
