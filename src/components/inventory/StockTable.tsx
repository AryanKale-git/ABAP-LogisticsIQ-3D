import { Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { StatusBadge, type Status } from '@/components/ui/StatusBadge';
import { tempClasses } from '@/data';
import { expiryStatus, type ReorderStatus, type SkuRow } from '@/engine/inventory';
import { REORDER_BADGE } from './labels';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_RANK: Record<ReorderStatus, number> = { REORDER_NOW: 0, REORDER_SOON: 1, OK: 2 };

export function ExpiryBadge({ days }: { days: number | null }) {
  if (days === null) return <span className="text-muted-foreground">-</span>;
  const s = expiryStatus(days);
  const map: Record<typeof s, Status> = { EXPIRED: 'danger', CRITICAL: 'danger', SOON: 'warning', OK: 'pending' };
  return (
    <StatusBadge status={map[s]} className="tabular">
      {s === 'EXPIRED' ? 'Expired' : `${days} d`}
    </StatusBadge>
  );
}

const tempLabel = new Map(tempClasses.map((t) => [t.id, t.label]));

interface Props {
  rows: SkuRow[];
  selectedId: string | null;
  onSelect: (itemId: string) => void;
  onAdd: (row: SkuRow) => void;
  filterLabel?: string;
  onClearFilter?: () => void;
}

/** Stock by SKU for the chosen warehouse(s), most urgent first. */
export function StockTable({ rows, selectedId, onSelect, onAdd, filterLabel, onClearFilter }: Props) {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => !needle || `${r.item.sku} ${r.item.name}`.toLowerCase().includes(needle))
      .sort(
        (a, b) =>
          STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
          a.daysOfCover - b.daysOfCover ||
          a.item.sku.localeCompare(b.item.sku),
      );
  }, [rows, q]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Search SKUs</span>
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search SKU or name"
            className="h-8 w-full rounded-md border bg-background pr-2 pl-7 text-xs"
          />
        </label>
        {filterLabel && (
          <button
            type="button"
            onClick={onClearFilter}
            className="rounded-full bg-primary/15 px-2 py-1 text-xs text-primary hover:bg-primary/25"
          >
            {filterLabel} ✕
          </button>
        )}
        <span className="text-xs text-muted-foreground tabular">{shown.length} SKUs</span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
        <table className="w-full text-xs">
          <caption className="sr-only">Stock by SKU with cover, expiry, class and reorder status</caption>
          <thead className="sticky top-0 z-10 bg-card text-left text-muted-foreground">
            <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
              <th scope="col">SKU</th>
              <th scope="col">Temp</th>
              <th scope="col" className="text-right">
                On hand
              </th>
              <th scope="col" className="text-right">
                Cover
              </th>
              <th scope="col">Next expiry</th>
              <th scope="col">Class</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Add</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const sel = r.item.id === selectedId;
              return (
                <tr
                  key={r.item.id}
                  onClick={() => onSelect(r.item.id)}
                  aria-selected={sel}
                  className={cn(
                    'cursor-pointer border-t transition-colors hover:bg-muted/50 [&>td]:px-2 [&>td]:py-1.5',
                    sel && 'bg-primary/10 hover:bg-primary/15',
                  )}
                >
                  <td>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(r.item.id);
                      }}
                      className="text-left"
                    >
                      <div className="font-medium">{r.item.sku}</div>
                      <div className="max-w-52 truncate text-muted-foreground">{r.item.name}</div>
                    </button>
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">{tempLabel.get(r.item.tempClass)}</td>
                  <td className="text-right tabular">{formatNumber(r.onHand)}</td>
                  <td className="text-right tabular">
                    {Number.isFinite(r.daysOfCover) ? `${Math.round(r.daysOfCover)} d` : '∞'}
                  </td>
                  <td>
                    <ExpiryBadge days={r.nextExpiryDays} />
                  </td>
                  <td className="font-semibold tabular">
                    {r.abc}
                    {r.xyz}
                  </td>
                  <td>
                    <StatusBadge status={REORDER_BADGE[r.status].status}>{REORDER_BADGE[r.status].text}</StatusBadge>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAdd(r);
                      }}
                      aria-label={`Add ${r.item.sku} to the load plan draft`}
                      title="Add to load plan draft"
                      className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-primary/15 hover:text-primary"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
