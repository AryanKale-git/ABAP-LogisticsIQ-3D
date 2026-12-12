import { describe, expect, it } from 'vitest';
import { demandHistory, inventory, items, meta } from '@/data';
import {
  buildInventoryModel,
  classifyAbcXyz,
  daysBetween,
  daysToReorder,
  expiryRisk,
  expiryStatus,
  fefoPick,
  fitHoltWinters,
  forecastHw,
  forecastSku,
  mape,
  normInv,
  reorderPoint,
  safetyStock,
} from '@/engine/inventory';
import type { InventoryRecord } from '@/types/domain';

const rec = (batch: string, qty: number, expiry: string): InventoryRecord => ({
  id: batch,
  warehouseId: 'WH-AMB',
  itemId: 'SKU-X',
  batch,
  qty,
  expiry,
  bin: 'A-01-1',
});

describe('Holt-Winters', () => {
  it('recovers a clean weekly pattern with trend', () => {
    const pattern = [10, 12, 14, 13, 11, 6, 4];
    const y = Array.from({ length: 84 }, (_, d) => pattern[d % 7]! + 0.05 * d);
    const fit = fitHoltWinters(y);
    const fc = forecastHw(fit, 7);
    const truth = Array.from({ length: 7 }, (_, i) => pattern[(84 + i) % 7]! + 0.05 * (84 + i));
    fc.forEach((v, i) => expect(v).toBeCloseTo(truth[i]!, 0));
    expect(mape(truth, fc)!).toBeLessThan(3);
  });

  it('never forecasts negative demand', () => {
    const y = Array.from({ length: 42 }, (_, d) => Math.max(0, 20 - d));
    expect(forecastHw(fitHoltWinters(y), 14).every((v) => v >= 0)).toBe(true);
  });

  it('MAPE ignores zero-demand days and is null without any', () => {
    expect(mape([0, 10], [5, 12])).toBeCloseTo(20);
    expect(mape([0, 0], [1, 1])).toBeNull();
  });

  it('backtests on a hold-out window', () => {
    const f = forecastSku(demandHistory[0]!.daily, 28, 14);
    expect(f.forecast).toHaveLength(28);
    expect(f.backtest.actual).toHaveLength(14);
    expect(f.sigma).toBeGreaterThan(0);
  });
});

describe('safety stock and reorder point', () => {
  it('inverse normal matches tables', () => {
    expect(normInv(0.95)).toBeCloseTo(1.6449, 4);
    expect(normInv(0.99)).toBeCloseTo(2.3263, 4);
    expect(normInv(0.5)).toBeCloseTo(0, 6);
    expect(normInv(0.01)).toBeCloseTo(-2.3263, 4);
  });

  it('SS = z·σ·√L and ROP adds lead-time demand', () => {
    expect(safetyStock(0.95, 10, 4)).toBeCloseTo(1.6449 * 10 * 2, 2);
    expect(reorderPoint([5, 5, 5, 5, 5], 4, 7)).toBe(27);
  });

  it('days to reorder point', () => {
    expect(daysToReorder(20, 25, [5, 5])).toBe(0);
    expect(daysToReorder(40, 25, [5, 5, 5, 5])).toBe(3);
    expect(daysToReorder(1000, 25, [1, 1])).toBeNull();
  });
});

describe('ABC/XYZ', () => {
  it('classifies by value share and weekly variability', () => {
    const steady = Array(28).fill(10);
    const erratic = [...Array(7).fill(0), ...Array(7).fill(30), ...Array(7).fill(0), ...Array(7).fill(5)];
    const rows = classifyAbcXyz([
      { itemId: 'big', daily: steady, unitValue: 1000 },
      { itemId: 'mid', daily: steady, unitValue: 100 },
      { itemId: 'small', daily: erratic, unitValue: 10 },
    ]);
    const by = Object.fromEntries(rows.map((r) => [r.itemId, r]));
    expect(by.big!.abc).toBe('A');
    expect(by.big!.xyz).toBe('X');
    expect(by.small!.abc).toBe('C');
    expect(by.small!.xyz).toBe('Z');
    expect(rows[rows.length - 1]!.cumShare).toBeCloseTo(1);
  });
});

describe('FEFO', () => {
  const today = '2026-12-01';
  const stock = [rec('late', 10, '2027-06-01'), rec('early', 5, '2026-12-10'), rec('gone', 50, '2026-11-20')];

  it('picks the earliest-expiring batch first and skips expired stock', () => {
    const r = fefoPick(stock, 8, today);
    expect(r.picks.map((p) => [p.record.batch, p.qty])).toEqual([
      ['early', 5],
      ['late', 3],
    ]);
    expect(r.shortfall).toBe(0);
    expect(fefoPick(stock, 30, today).shortfall).toBe(15);
  });

  it('expiry status bands', () => {
    expect(expiryStatus(daysBetween(today, '2026-11-30'))).toBe('EXPIRED');
    expect(expiryStatus(3)).toBe('CRITICAL');
    expect(expiryStatus(20)).toBe('SOON');
    expect(expiryStatus(90)).toBe('OK');
  });

  it('expiry risk counts units that cannot be used in time', () => {
    // 1 unit/day: by 10 Dec only 10 units can be used, so the early batch (5) is safe.
    expect(expiryRisk([rec('a', 5, '2026-12-10')], 1, today)).toBe(0);
    expect(expiryRisk([rec('a', 25, '2026-12-10')], 1, today)).toBe(15);
  });
});

describe('inventory model on seed data', () => {
  const rows = buildInventoryModel(items, inventory, demandHistory, {
    today: meta.referenceDate,
    serviceLevel: 0.95,
  });

  it('covers every stocked SKU with a consistent reorder status', () => {
    expect(rows.length).toBe(60);
    for (const r of rows) {
      expect(r.reorderPoint).toBeGreaterThanOrEqual(r.safetyStock);
      if (r.status === 'REORDER_NOW') {
        expect(r.onHand).toBeLessThanOrEqual(r.reorderPoint);
        expect(r.suggestedOrder).toBeGreaterThan(0);
      }
    }
  });

  it('has a mix of statuses and classes to show', () => {
    expect(new Set(rows.map((r) => r.status)).size).toBe(3);
    expect(new Set(rows.map((r) => r.abc + r.xyz)).size).toBeGreaterThanOrEqual(6);
  });

  it('a higher service level never lowers safety stock', () => {
    const hi = buildInventoryModel(items, inventory, demandHistory, { today: meta.referenceDate, serviceLevel: 0.99 });
    hi.forEach((r, i) => expect(r.safetyStock).toBeGreaterThanOrEqual(rows[i]!.safetyStock));
  });
});
