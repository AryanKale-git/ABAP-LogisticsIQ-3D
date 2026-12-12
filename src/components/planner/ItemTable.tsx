import { Download, Minus, Plus, Trash2, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { freightTypes, inventory } from '@/data';
import { skuColor } from '@/lib/colors';
import { downloadFile } from '@/lib/csv';
import { formatDims, formatKg } from '@/lib/format';
import { CSV_TEMPLATE, importItemsCsv } from '@/lib/itemImport';
import { useAppStore } from '@/store/useAppStore';
import type { Item } from '@/types/domain';

const stockByItem = inventory.reduce(
  (m, r) => m.set(r.itemId, (m.get(r.itemId) ?? 0) + r.qty),
  new Map<string, number>(),
);

/** Order lines: quantity steppers, drop stop, delete, add from catalogue / inventory, CSV import. */
export function ItemTable({ catalogue }: { catalogue: { list: Item[]; map: Map<string, Item> } }) {
  const lines = useAppStore((s) => s.planner.lines);
  const freightType = useAppStore((s) => s.planner.freightType);
  const updateLine = useAppStore((s) => s.updateLine);
  const removeLine = useAppStore((s) => s.removeLine);
  const addLine = useAppStore((s) => s.addLine);
  const importLines = useAppStore((s) => s.importLines);
  const [pick, setPick] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => {
    const ordered = [...freightTypes].sort((a, b) =>
      a.id === freightType ? -1 : b.id === freightType ? 1 : 0,
    );
    const g = ordered.map((f) => ({
      label: f.label,
      items: catalogue.list.filter((i) => i.freightType === f.id),
    }));
    const custom = catalogue.list.filter((i) => !i.freightType);
    if (custom.length) g.push({ label: 'Imported (CSV)', items: custom });
    return g.filter((x) => x.items.length);
  }, [catalogue.list, freightType]);

  const totals = lines.reduce(
    (t, l) => {
      const it = catalogue.map.get(l.itemId);
      if (!it) return t;
      t.units += l.qty;
      t.kg += l.qty * it.weightKg;
      t.m3 += l.qty * it.lengthM * it.widthM * it.heightM;
      return t;
    },
    { units: 0, kg: 0, m3: 0 },
  );

  const add = () => {
    if (!pick) return;
    const i = lines.findIndex((l) => l.itemId === pick);
    if (i >= 0) updateLine(i, { qty: Math.min(999, lines[i]!.qty + 1) });
    else addLine({ itemId: pick, qty: 1, dropStop: 1 });
    setPick('');
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    const r = importItemsCsv(text, catalogue.list);
    if (r.lines.length) {
      importLines(r.lines, r.customItems, false);
      toast.success(
        `Imported ${r.lines.length} line(s)${r.customItems.length ? `, ${r.customItems.length} new SKU(s)` : ''}.`,
      );
    }
    if (r.errors.length)
      toast.warning(`${r.errors.length} row(s) skipped`, { description: r.errors.slice(0, 4).join(' ') });
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-2">
      <div className="max-h-[340px] overflow-auto rounded-lg border">
        <table className="w-full text-xs">
          <caption className="sr-only">Items to load</caption>
          <thead className="sticky top-0 bg-card text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="p-1.5 text-left font-medium">
                Item
              </th>
              <th scope="col" className="p-1.5 font-medium">
                Qty
              </th>
              <th scope="col" className="p-1.5 font-medium" title="Drop stop (1 = first delivery)">
                Stop
              </th>
              <th scope="col" className="p-1.5">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const it = catalogue.map.get(l.itemId);
              return (
                <tr key={`${l.itemId}-${i}`} className="border-b last:border-0">
                  <td className="p-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="size-2.5 shrink-0 rounded-sm"
                        style={{ background: skuColor(l.itemId, it?.colorHex) }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium" title={it?.name}>
                          {it?.name ?? l.itemId}
                        </span>
                        <span className="block text-[10px] text-muted-foreground tabular">
                          {it
                            ? `${it.sku} · ${formatDims(it.lengthM, it.widthM, it.heightM)} · ${formatKg(it.weightKg)}`
                            : 'Unknown SKU'}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="p-1.5">
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        className="rounded p-0.5 hover:bg-accent"
                        aria-label={`Decrease ${it?.name ?? 'item'}`}
                        onClick={() => updateLine(i, { qty: Math.max(1, l.qty - 1) })}
                      >
                        <Minus className="size-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={l.qty}
                        onChange={(e) => updateLine(i, { qty: clamp(Number(e.target.value), 1, 999) })}
                        className="w-10 rounded border bg-background px-1 text-center tabular"
                        aria-label={`Quantity of ${it?.name ?? 'item'}`}
                      />
                      <button
                        type="button"
                        className="rounded p-0.5 hover:bg-accent"
                        aria-label={`Increase ${it?.name ?? 'item'}`}
                        onClick={() => updateLine(i, { qty: Math.min(999, l.qty + 1) })}
                      >
                        <Plus className="size-3" />
                      </button>
                    </div>
                  </td>
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={l.dropStop}
                      onChange={(e) => updateLine(i, { dropStop: clamp(Number(e.target.value), 1, 20) })}
                      className="w-9 rounded border bg-background px-1 text-center tabular"
                      aria-label={`Drop stop for ${it?.name ?? 'item'}`}
                    />
                  </td>
                  <td className="p-1.5">
                    <button
                      type="button"
                      className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                      aria-label={`Remove ${it?.name ?? 'item'}`}
                      onClick={() => removeLine(i)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
            {!lines.length && (
              <tr>
                <td colSpan={4} className="p-4 text-center text-muted-foreground">
                  No items yet. Add a SKU below, import a CSV or pick a scenario.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground tabular">
        {lines.length} lines · {totals.units} units · {formatKg(totals.kg)} · {totals.m3.toFixed(1)} m³
      </p>
      <div className="flex gap-1.5">
        <select
          value={pick}
          onChange={(e) => setPick(e.target.value)}
          className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs"
          aria-label="SKU to add (stock from inventory)"
        >
          <option value="">Add SKU from inventory…</option>
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.sku} {it.name}
                  {stockByItem.has(it.id) ? ` (${stockByItem.get(it.id)} in stock)` : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <Button size="sm" onClick={add} disabled={!pick}>
          <Plus /> Add
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])}
          aria-hidden="true"
          tabIndex={-1}
        />
        <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
          <Upload /> Import CSV
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => downloadFile('loadlens-items-template.csv', CSV_TEMPLATE, 'text/csv')}
        >
          <Download /> Template
        </Button>
      </div>
    </div>
  );
}

const clamp = (n: number, lo: number, hi: number) =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : lo;
