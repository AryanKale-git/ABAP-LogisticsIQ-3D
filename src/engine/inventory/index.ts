/**
 * Inventory model: joins stock, demand history and SKU master into one row per SKU with
 * forecast, safety stock, reorder point, ABC/XYZ class and expiry risk. Pure and deterministic.
 */
import type { DemandHistory, InventoryRecord, Item } from '@/types/domain';
import { classifyAbcXyz, type Abc, type Xyz } from './abcXyz';
import { daysBetween, expiryRisk } from './fefo';
import { forecastSku, type SkuForecast } from './holtWinters';
import { daysToReorder, reorderPoint, reorderStatus, safetyStock, type ReorderStatus } from './safetyStock';

export * from './abcXyz';
export * from './fefo';
export * from './holtWinters';
export * from './safetyStock';

/** Supplier lead time by warehouse (days). Illustrative seed values. */
export const LEAD_TIME_DAYS: Record<string, number> = { 'WH-AMB': 7, 'WH-COLD': 5, 'WH-FRZ': 10 };
export const FORECAST_HORIZON = 28;
/** Order-up-to cover after the reorder point, in days of forecast demand. */
export const REVIEW_DAYS = 14;

export interface InventoryOptions {
  today: string;
  serviceLevel: number;
  leadTimes?: Record<string, number>;
}

export interface SkuRow {
  item: Item;
  warehouseId: string;
  batches: InventoryRecord[];
  onHand: number;
  expiredQty: number;
  history: number[];
  fc: SkuForecast;
  avgDaily: number;
  leadTimeDays: number;
  safetyStock: number;
  reorderPoint: number;
  daysToReorder: number | null;
  status: ReorderStatus;
  /** Days of cover at the forecast rate (Infinity when there is no demand). */
  daysOfCover: number;
  suggestedOrder: number;
  expiryRiskQty: number;
  nextExpiryDays: number | null;
  abc: Abc;
  xyz: Xyz;
  cv: number;
  consumptionValue: number;
}

export function buildInventoryModel(
  items: Item[],
  stock: InventoryRecord[],
  demand: DemandHistory[],
  opts: InventoryOptions,
): SkuRow[] {
  const lt = opts.leadTimes ?? LEAD_TIME_DAYS;
  const histBy = new Map(demand.map((d) => [d.itemId, d.daily]));
  const stockBy = new Map<string, InventoryRecord[]>();
  for (const r of stock) stockBy.set(r.itemId, [...(stockBy.get(r.itemId) ?? []), r]);
  const classes = new Map(
    classifyAbcXyz(
      items.filter((i) => histBy.has(i.id)).map((i) => ({ itemId: i.id, daily: histBy.get(i.id)!, unitValue: i.valueInr })),
    ).map((c) => [c.itemId, c]),
  );

  const rows: SkuRow[] = [];
  for (const item of items) {
    const history = histBy.get(item.id);
    const batches = stockBy.get(item.id);
    if (!history || !batches?.length) continue;
    const warehouseId = batches[0]!.warehouseId;
    const live = batches.filter((b) => daysBetween(opts.today, b.expiry) >= 0);
    const onHand = live.reduce((n, b) => n + b.qty, 0);
    const expiredQty = batches.reduce((n, b) => n + b.qty, 0) - onHand;
    const fc = forecastSku(history, FORECAST_HORIZON);
    const avgDaily = fc.forecast.reduce((a, b) => a + b, 0) / fc.forecast.length;
    const leadTimeDays = lt[warehouseId] ?? 7;
    const ss = safetyStock(opts.serviceLevel, fc.sigma, leadTimeDays);
    const rop = reorderPoint(fc.forecast, leadTimeDays, ss);
    const days = daysToReorder(onHand, rop, fc.forecast);
    const orderUpTo = rop + avgDaily * REVIEW_DAYS;
    const cls = classes.get(item.id)!;
    const expiries = live.map((b) => daysBetween(opts.today, b.expiry));
    rows.push({
      item,
      warehouseId,
      batches,
      onHand,
      expiredQty,
      history,
      fc,
      avgDaily,
      leadTimeDays,
      safetyStock: ss,
      reorderPoint: rop,
      daysToReorder: days,
      status: reorderStatus(days),
      daysOfCover: avgDaily > 0 ? onHand / avgDaily : Infinity,
      suggestedOrder: days === 0 ? Math.max(0, Math.ceil(orderUpTo - onHand)) : 0,
      expiryRiskQty: expiryRisk(live, avgDaily, opts.today),
      nextExpiryDays: expiries.length ? Math.min(...expiries) : null,
      abc: cls.abc,
      xyz: cls.xyz,
      cv: cls.cv,
      consumptionValue: cls.consumptionValue,
    });
  }
  return rows;
}
