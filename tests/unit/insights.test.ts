import { describe, expect, it } from 'vitest';
import { demandHistory, inventory, items, kpiHistory, meta, shipments, vehicles } from '@/data';
import { buildInventoryModel } from '@/engine/inventory';
import {
  buildInsights,
  consolidationInsights,
  detectAnomalies,
  ewma,
  fillAnomalyInsights,
  roadKm,
  sensorInsights,
} from '@/engine/insights';

describe('EWMA anomaly detection', () => {
  it('ewma smooths towards the input', () => {
    const e = ewma([0, 10, 10, 10], 0.5);
    expect(e[1]).toBeCloseTo(5);
    expect(e[3]).toBeCloseTo(8.75);
  });

  it('flags a spike in a noisy stream and nothing in the noise', () => {
    const xs = Array.from({ length: 80 }, (_, i) => 5 + Math.sin(i * 1.7) * 0.3);
    expect(detectAnomalies(xs, { threshold: 4 })).toEqual([]);
    xs[50] = 12;
    const a = detectAnomalies(xs, { threshold: 4 });
    expect(a.map((x) => x.index)).toEqual([50]);
    expect(a[0]!.z).toBeGreaterThan(4);
  });

  it('a spike does not hide the next one (down-weighted update)', () => {
    const xs = Array.from({ length: 60 }, (_, i) => 5 + Math.sin(i) * 0.2);
    xs[30] = 9;
    xs[32] = 9;
    expect(detectAnomalies(xs, { threshold: 4 }).map((a) => a.index)).toEqual([30, 32]);
  });

  it('needs more points than the warm-up', () => {
    expect(detectAnomalies([1, 2, 3], { warmup: 10 })).toEqual([]);
  });
});

describe('Smart insights on seed data', () => {
  it('road distance is a sane multiple of the straight line', () => {
    const km = roadKm([19.076, 72.8777], [23.0225, 72.5714]); // Mumbai → Ahmedabad
    expect(km).toBeGreaterThan(500);
    expect(km).toBeLessThan(600);
  });

  it('finds the S-104 / S-109 consolidation with a rupee saving', () => {
    const c = consolidationInsights(shipments, vehicles);
    expect(c).toHaveLength(1);
    expect(c[0]!.text).toMatch(/S-104 and S-109/);
    expect(c[0]!.valueInr).toBeGreaterThan(0);
  });

  it('flags the under-filled S-117 as a fill-rate anomaly', () => {
    expect(fillAnomalyInsights(shipments).map((i) => i.id)).toContain('fill-S-117');
  });

  it('sensor insight fires on door activity in the last hour', () => {
    const temps = Array.from({ length: 200 }, (_, i) => 5 + Math.sin(i / 5) * 0.2);
    const quiet = sensorInsights([{ label: 'B', tempsC: temps, doorsMin: [10], nowMin: 190 }]);
    const busy = sensorInsights([{ label: 'B', tempsC: temps, doorsMin: [150, 165, 180], nowMin: 190 }]);
    expect(quiet).toEqual([]);
    expect(busy[0]!.text).toMatch(/3 door-open events/);
  });

  it('builds a ranked list, most urgent first', () => {
    const rows = buildInventoryModel(items, inventory, demandHistory, { today: meta.referenceDate, serviceLevel: 0.95 });
    const list = buildInsights({ shipments, vehicles, kpiHistory, inventory: rows, sensors: [] });
    const rank = { danger: 0, warning: 1, info: 2, ok: 3 };
    for (let i = 1; i < list.length; i++) expect(rank[list[i]!.severity]).toBeGreaterThanOrEqual(rank[list[i - 1]!.severity]);
    expect(new Set(list.map((i) => i.kind)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
  });
});
