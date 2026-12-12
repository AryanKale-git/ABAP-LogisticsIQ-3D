import { AlertTriangle, Boxes, CalendarClock, IndianRupee } from 'lucide-react';
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { FullscreenFrame } from '@/components/ui/FullscreenButton';
import { AbcXyzHeatmap } from '@/components/inventory/AbcXyzHeatmap';
import { BinDetails } from '@/components/inventory/BinDetails';
import { FefoList } from '@/components/inventory/FefoList';
import { ForecastChart, StockProjection } from '@/components/inventory/ForecastChart';
import { REORDER_BADGE } from '@/components/inventory/labels';
import { ReorderAlerts } from '@/components/inventory/ReorderAlerts';
import { ShipmentDraft } from '@/components/inventory/ShipmentDraft';
import { StockTable } from '@/components/inventory/StockTable';
import type { TwinCell } from '@/components/three/warehouse/WarehouseTwin';
import { KpiCard } from '@/components/ui/KpiCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { inventory, tempClasses, warehouses } from '@/data';
import { daysBetween, expiryStatus, type SkuRow } from '@/engine/inventory';
import { allBins } from '@/engine/inventory/bins';
import { INVENTORY_TODAY, useInventoryModel } from '@/hooks/useInventory';
import { formatDate, formatInrCompact, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { BinColorMode } from '@/store/slices/inventorySlice';
import type { InventoryRecord } from '@/types/domain';

const WarehouseTwin = lazy(() => import('@/components/three/warehouse/WarehouseTwin'));

const RED = '#ef4444';
const AMBER = '#f59e0b';
const TEAL = '#2cc3b5';
const SERVICE_LEVELS = [0.9, 0.95, 0.975, 0.99];
const tempColor = new Map(tempClasses.map((t) => [t.id, t.colorHex]));
const tempLabel = new Map(tempClasses.map((t) => [t.id, t.label]));

const MODE_LABEL: Record<BinColorMode, string> = { STOCK: 'Reorder status', EXPIRY: 'Expiry', TEMP: 'Temperature class' };
const LEGEND: Record<Exclude<BinColorMode, 'TEMP'>, [string, string][]> = {
  STOCK: [
    [RED, 'Reorder now'],
    [AMBER, 'Reorder soon'],
    [TEAL, 'Healthy'],
  ],
  EXPIRY: [
    [RED, 'Expired or ≤ 7 days'],
    [AMBER, '≤ 30 days'],
    [TEAL, 'Later'],
  ],
};

function Panel({ title, children, className, action }: { title: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn('rounded-xl border bg-card p-4', className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Colour of one bin: the most urgent signal among the batches it holds. */
function binColor(recs: InventoryRecord[], mode: BinColorMode, byId: Map<string, SkuRow>): string {
  if (mode === 'TEMP') return tempColor.get(byId.get(recs[0]!.itemId)?.item.tempClass ?? 'AMBIENT') ?? TEAL;
  let worst = 2;
  for (const r of recs) {
    const level =
      mode === 'STOCK'
        ? ({ REORDER_NOW: 0, REORDER_SOON: 1, OK: 2 } as const)[byId.get(r.itemId)?.status ?? 'OK']
        : ({ EXPIRED: 0, CRITICAL: 0, SOON: 1, OK: 2 } as const)[expiryStatus(daysBetween(INVENTORY_TODAY, r.expiry))];
    worst = Math.min(worst, level);
  }
  return [RED, AMBER, TEAL][worst]!;
}

export default function InventoryPage() {
  const { rows, byId } = useInventoryModel();
  const ui = useAppStore((s) => s.inventoryUi);
  const inv = useAppStore((s) => s.inventory);
  const setWarehouse = useAppStore((s) => s.setInventoryWarehouse);
  const selectItem = useAppStore((s) => s.selectInventoryItem);
  const selectBin = useAppStore((s) => s.selectBin);
  const setServiceLevel = useAppStore((s) => s.setServiceLevel);
  const setBinColor = useAppStore((s) => s.setBinColor);
  const addToDraft = useAppStore((s) => s.addToDraft);
  const dark = useAppStore((s) => s.settings.theme) === 'dark';
  const [cell, setCell] = useState<string | null>(null);

  const whRows = ui.warehouseId === 'ALL' ? rows : rows.filter((r) => r.warehouseId === ui.warehouseId);
  const tableRows = cell ? whRows.filter((r) => r.abc + r.xyz === cell) : whRows;
  const selected = (ui.selectedItemId && byId.get(ui.selectedItemId)) || tableRows[0] || null;
  const twinWh = ui.warehouseId === 'ALL' ? (selected?.warehouseId ?? warehouses[0]!.id) : ui.warehouseId;
  const twinName = warehouses.find((w) => w.id === twinWh)?.name ?? twinWh;

  const binRecords = useMemo(() => {
    const m = new Map<string, InventoryRecord[]>();
    for (const r of inventory) if (r.warehouseId === twinWh) m.set(r.bin, [...(m.get(r.bin) ?? []), r]);
    return m;
  }, [twinWh]);

  const cells = useMemo<TwinCell[]>(
    () =>
      allBins().map((b) => {
        const recs = binRecords.get(b.code);
        return recs
          ? { ...b, filled: true, color: binColor(recs, inv.binColor, byId) }
          : { ...b, filled: false, color: dark ? '#334155' : '#cbd5e1' };
      }),
    [binRecords, inv.binColor, byId, dark],
  );

  const addDefault = (r: SkuRow) => addToDraft(r.item.id, Math.max(1, Math.min(r.onHand, Math.ceil(r.avgDaily * 7))));
  const value = whRows.reduce((v, r) => v + r.onHand * r.item.valueInr, 0);
  const reorder = whRows.filter((r) => r.status !== 'OK').length;
  const expiring = whRows.filter((r) => r.nextExpiryDays !== null && r.nextExpiryDays <= 30).length;
  const occupied = [...binRecords.keys()].sort();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Inventory"
        description="Stock by warehouse and temperature zone, FEFO picking, Smart demand forecasts and reorder points. Stock is seed data as of the reference date."
      />

      <div role="radiogroup" aria-label="Warehouse" className="flex flex-wrap gap-2">
        {[{ id: 'ALL', name: 'All warehouses', zone: null as string | null }, ...warehouses].map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={ui.warehouseId === w.id}
            onClick={() => setWarehouse(w.id)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs transition-colors',
              ui.warehouseId === w.id ? 'border-primary bg-primary/15 text-primary' : 'hover:bg-muted',
            )}
          >
            {w.name}
            {w.zone && <span className="ml-1 text-muted-foreground">· {tempLabel.get(w.zone as never)}</span>}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">Service level</span>
          <select
            value={inv.serviceLevel}
            onChange={(e) => setServiceLevel(Number(e.target.value))}
            className="h-8 rounded-md border bg-background px-2 tabular"
          >
            {SERVICE_LEVELS.map((s) => (
              <option key={s} value={s}>
                {(s * 100).toFixed(s === 0.975 ? 1 : 0)}%
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="SKUs in stock" value={whRows.length} icon={Boxes} hint={`${formatNumber(whRows.reduce((n, r) => n + r.onHand, 0))} units`} index={0} />
        <KpiCard label="Stock value" value={value} format={formatInrCompact} icon={IndianRupee} hint="At unit value" index={1} />
        <KpiCard label="Reorder alerts" value={reorder} icon={AlertTriangle} hint="Now or within 7 days" index={2} />
        <KpiCard label="Expiring ≤ 30 days" value={expiring} icon={CalendarClock} hint={`As of ${formatDate(INVENTORY_TODAY)}`} index={3} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title="Stock" className="flex h-[520px] flex-col">
          <StockTable
            rows={tableRows}
            selectedId={selected?.item.id ?? null}
            onSelect={selectItem}
            onAdd={addDefault}
            filterLabel={cell ? `Class ${cell}` : undefined}
            onClearFilter={() => setCell(null)}
          />
        </Panel>
        <div className="space-y-4">
          <Panel title="ABC/XYZ matrix">
            <AbcXyzHeatmap rows={whRows} active={cell} onPick={setCell} />
          </Panel>
          <Panel title="Smart alerts">
            <ReorderAlerts rows={whRows} onSelect={selectItem} />
          </Panel>
        </div>
      </div>

      {selected && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Panel
            title={`Smart forecast: ${selected.item.sku} ${selected.item.name}`}
            action={<StatusBadge status={REORDER_BADGE[selected.status].status}>{REORDER_BADGE[selected.status].text}</StatusBadge>}
          >
            <ForecastChart row={selected} />
            <dl className="my-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
              {[
                ['Backtest MAPE', selected.fc.backtest.mapePct === null ? 'n/a' : `${selected.fc.backtest.mapePct.toFixed(0)}%`],
                ['Safety stock', formatNumber(selected.safetyStock)],
                ['Reorder point', formatNumber(selected.reorderPoint)],
                ['On hand', formatNumber(selected.onHand)],
                ['Lead time', `${selected.leadTimeDays} days`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-muted/40 p-2">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-semibold tabular">{v}</dd>
                </div>
              ))}
            </dl>
            <StockProjection row={selected} />
            <p className="mt-2 text-[11px] text-muted-foreground">
              Holt-Winters (additive, weekly season) fitted on 90 days; MAPE from a 14-day hold-out. Safety stock = z × σ
              × √lead time at {(inv.serviceLevel * 100).toFixed(1)}% service. Statistics, not AI.
            </p>
          </Panel>
          <Panel title="FEFO batches">
            <FefoList row={selected} />
          </Panel>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel
          title={`Warehouse twin: ${twinName}`}
          action={
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Colour bins by">
              {(Object.keys(MODE_LABEL) as BinColorMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={inv.binColor === m}
                  onClick={() => setBinColor(m)}
                  className={cn(
                    'rounded-md px-2 py-1 text-xs',
                    inv.binColor === m ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  {MODE_LABEL[m]}
                </button>
              ))}
            </div>
          }
        >
          <FullscreenFrame className="h-[440px] overflow-hidden rounded-lg border">
            <Suspense fallback={<div className="grid h-full place-items-center text-sm text-muted-foreground">Loading 3D view…</div>}>
              <WarehouseTwin
                cells={cells}
                selected={ui.selectedBin}
                onSelect={selectBin}
                dark={dark}
                label={`3D view of ${twinName}`}
                summary={`${occupied.length} of ${cells.length} bins hold stock, coloured by ${MODE_LABEL[inv.binColor].toLowerCase()}. Use the bin list next to the view to inspect a bin.`}
              />
            </Suspense>
          </FullscreenFrame>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {inv.binColor === 'TEMP'
              ? [...new Set(cells.filter((c) => c.filled).map((c) => c.color))].map((c) => (
                  <span key={c} className="flex items-center gap-1">
                    <span className="size-3 rounded-sm" style={{ background: c }} />
                    {tempClasses.find((t) => t.colorHex === c)?.label}
                  </span>
                ))
              : LEGEND[inv.binColor].map(([c, l]) => (
                  <span key={l} className="flex items-center gap-1">
                    <span className="size-3 rounded-sm" style={{ background: c }} />
                    {l}
                  </span>
                ))}
            <span className="ml-auto">Drag to orbit, scroll to zoom, click a bin.</span>
          </div>
        </Panel>
        <div className="space-y-4">
          <Panel title={ui.selectedBin ? `Bin ${ui.selectedBin}` : 'Bin details'}>
            <label className="mb-3 flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Jump to bin</span>
              <select
                value={ui.selectedBin ?? ''}
                onChange={(e) => selectBin(e.target.value || null)}
                className="h-7 flex-1 rounded-md border bg-background px-2 tabular"
              >
                <option value="">Choose an occupied bin…</option>
                {occupied.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            {ui.selectedBin ? (
              <BinDetails
                code={ui.selectedBin}
                records={binRecords.get(ui.selectedBin) ?? []}
                byId={byId}
                onAdd={addToDraft}
                onShowSku={selectItem}
              />
            ) : (
              <p className="text-xs text-muted-foreground">Click a bin in the 3D view to see its batches.</p>
            )}
          </Panel>
          <Panel title="Load plan draft">
            <ShipmentDraft byId={byId} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
