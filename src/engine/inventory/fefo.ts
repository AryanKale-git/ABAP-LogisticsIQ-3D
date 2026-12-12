/** FEFO (first expired, first out) picking and expiry risk. Dates are ISO yyyy-mm-dd. */
import type { InventoryRecord } from '@/types/domain';

const DAY_MS = 86_400_000;

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);
}

export type ExpiryStatus = 'EXPIRED' | 'CRITICAL' | 'SOON' | 'OK';

export function expiryStatus(daysLeft: number): ExpiryStatus {
  if (daysLeft < 0) return 'EXPIRED';
  if (daysLeft <= 7) return 'CRITICAL';
  if (daysLeft <= 30) return 'SOON';
  return 'OK';
}

export interface Pick {
  record: InventoryRecord;
  qty: number;
  daysLeft: number;
}

export interface PickResult {
  picks: Pick[];
  picked: number;
  shortfall: number;
}

/** Batches of one SKU in FEFO order, skipping expired stock. Ties break on batch id. */
export function fefoOrder(records: InventoryRecord[], today: string): InventoryRecord[] {
  return records
    .filter((r) => r.qty > 0 && daysBetween(today, r.expiry) >= 0)
    .sort((a, b) => a.expiry.localeCompare(b.expiry) || a.batch.localeCompare(b.batch));
}

export function fefoPick(records: InventoryRecord[], qty: number, today: string): PickResult {
  const picks: Pick[] = [];
  let left = Math.max(0, Math.floor(qty));
  for (const r of fefoOrder(records, today)) {
    if (left <= 0) break;
    const take = Math.min(left, r.qty);
    picks.push({ record: r, qty: take, daysLeft: daysBetween(today, r.expiry) });
    left -= take;
  }
  return { picks, picked: qty - left, shortfall: left };
}

/**
 * Units expected to expire before they are used, if stock is consumed FEFO at a constant daily
 * rate. Each batch can only be used between today and its expiry date.
 */
export function expiryRisk(records: InventoryRecord[], dailyRate: number, today: string): number {
  let used = 0; // cumulative units consumed by the time each batch expires
  let waste = 0;
  for (const r of fefoOrder(records, today)) {
    const capacity = dailyRate * (daysBetween(today, r.expiry) + 1);
    const usable = Math.max(0, Math.min(r.qty, capacity - used));
    waste += r.qty - usable;
    used += usable;
  }
  return Math.round(waste);
}
