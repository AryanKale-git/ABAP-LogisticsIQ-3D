import { Minus, Plus, Trash2, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { freightTypes, warehouses } from '@/data';
import type { SkuRow } from '@/engine/inventory';
import { draftFreightType, useCreateShipment } from '@/hooks/useInventory';
import { formatKg, formatM3, formatNumber } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';

/** Outbound shipment built from stock. "Create shipment" replaces the Load Planner's lines. */
export function ShipmentDraft({ byId }: { byId: Map<string, SkuRow> }) {
  const draft = useAppStore((s) => s.inventory.draft);
  const setQty = useAppStore((s) => s.setDraftQty);
  const remove = useAppStore((s) => s.removeFromDraft);
  const clear = useAppStore((s) => s.clearDraft);
  const create = useCreateShipment();

  const lines = draft.flatMap((l) => {
    const row = byId.get(l.itemId);
    return row ? [{ ...l, row }] : [];
  });
  if (!lines.length)
    return (
      <p className="text-xs text-muted-foreground">
        Empty. Add SKUs with <Plus className="inline size-3" aria-label="plus" /> in the stock table or from a bin in
        the warehouse view.
      </p>
    );

  const rows = lines.map((l) => l.row);
  const volume = lines.reduce((v, l) => v + l.qty * l.row.item.lengthM * l.row.item.widthM * l.row.item.heightM, 0);
  const weight = lines.reduce((w, l) => w + l.qty * l.row.item.weightKg, 0);
  const whs = new Set(rows.map((r) => r.warehouseId));
  const freight = freightTypes.find((f) => f.id === draftFreightType(rows));

  return (
    <div className="space-y-3 text-xs">
      <ul className="space-y-1.5">
        {lines.map((l) => {
          const over = l.qty > l.row.onHand;
          return (
            <li key={l.itemId} className="flex items-center gap-2 rounded-lg border p-2">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{l.row.item.sku}</div>
                <div className="truncate text-muted-foreground">{l.row.item.name}</div>
                {over && <div className="text-warning">Only {formatNumber(l.row.onHand)} unexpired on hand</div>}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Fewer ${l.row.item.sku}`}
                  onClick={() => setQty(l.itemId, l.qty - 1)}
                  className="grid size-6 place-items-center rounded-md border hover:bg-muted"
                >
                  <Minus className="size-3" />
                </button>
                <input
                  type="number"
                  min={1}
                  value={l.qty}
                  aria-label={`Quantity of ${l.row.item.sku}`}
                  onChange={(e) => setQty(l.itemId, Number(e.target.value) || 1)}
                  className="h-6 w-14 rounded-md border bg-background px-1 text-center tabular"
                />
                <button
                  type="button"
                  aria-label={`More ${l.row.item.sku}`}
                  onClick={() => setQty(l.itemId, l.qty + 1)}
                  className="grid size-6 place-items-center rounded-md border hover:bg-muted"
                >
                  <Plus className="size-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${l.row.item.sku}`}
                  onClick={() => remove(l.itemId)}
                  className="grid size-6 place-items-center rounded-md text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2 text-center tabular">
        <div>
          <div className="text-muted-foreground">Units</div>
          <div className="font-semibold">{formatNumber(lines.reduce((n, l) => n + l.qty, 0))}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Volume</div>
          <div className="font-semibold">{formatM3(volume, 1)}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Weight</div>
          <div className="font-semibold">{formatKg(weight)}</div>
        </div>
      </div>
      {whs.size > 1 && (
        <p className="text-warning">
          Picks from {whs.size} warehouses ({[...whs].map((w) => warehouses.find((x) => x.id === w)?.name).join(', ')}).
          Mixed temperature zones need a multi-temp trailer.
        </p>
      )}
      <p className="text-muted-foreground">
        Opens the Load Planner as <span className="text-foreground">{freight?.label ?? 'General'}</span> freight with
        these lines (replacing the current ones). Batches are picked FEFO.
      </p>
      <div className="flex gap-2">
        <Button size="sm" className="flex-1" onClick={() => create(rows, (id) => lines.find((l) => l.itemId === id)!.qty)}>
          <Truck /> Create shipment in Load Planner
        </Button>
        <Button size="sm" variant="ghost" onClick={clear}>
          Clear
        </Button>
      </div>
    </div>
  );
}
