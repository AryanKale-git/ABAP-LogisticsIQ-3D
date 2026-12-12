import { freightTypes, hazmatMatrix, items, scenarios, vehicles } from '@/data';
import { planLoad } from '@/engine/packing';
import { baselinePack } from '@/engine/packing/baseline';
import { expandLines } from '@/engine/packing/context';
import { improve } from '@/engine/packing/improve';
import { cheapestMix, packFleet } from '@/engine/packing/multiVehicle';
import { packSingle } from '@/engine/packing/packer';
import { describePosition, loadSequence } from '@/engine/packing/sequence';
import { sortUnits } from '@/engine/packing/sortStrategies';
import { ALL_RULES, ctxWith, mkItem, mkUnit, mkVehicle } from './helpers';

describe('packSingle', () => {
  it('packs 20 unit cubes into a 10×2×1 space perfectly', () => {
    const v = mkVehicle({ innerHeightM: 1 });
    const units = Array.from({ length: 20 }, () => mkUnit(mkItem({ weightKg: 10 })));
    const r = packSingle(units, v, ctxWith(ALL_RULES));
    expect(r.state.placed).toHaveLength(20);
    expect(r.plan.kpis.volumeFillPct).toBeCloseTo(100);
  });

  it('reports a reason for units that do not fit', () => {
    const v = mkVehicle({ innerLengthM: 1, innerWidthM: 1, innerHeightM: 1 });
    const r = packSingle(
      [mkUnit(mkItem({ lengthM: 2, widthM: 2, heightM: 2 })), mkUnit(), mkUnit()],
      v,
      ctxWith(ALL_RULES),
    );
    expect(r.plan.unplaced[0]!.reason).toMatch(/Larger than the vehicle/);
    expect(r.plan.unplaced).toHaveLength(2);
    expect(r.plan.warnings[0]).toMatch(/could not be loaded/);
  });

  it('puts later drops deeper (multi-drop LIFO)', () => {
    const v = mkVehicle({ innerHeightM: 1 });
    const ctx = ctxWith(ALL_RULES);
    const units = [
      ...Array.from({ length: 4 }, () => mkUnit(mkItem(), 1)),
      ...Array.from({ length: 4 }, () => mkUnit(mkItem(), 2)),
    ];
    const r = packSingle(sortUnits(units, v, ctx), v, ctx);
    const stop2End = Math.max(...r.state.placed.filter((p) => p.unit.dropStop === 2).map((p) => p.x + p.l));
    const stop1Start = Math.min(...r.state.placed.filter((p) => p.unit.dropStop === 1).map((p) => p.x));
    expect(stop2End).toBeLessThanOrEqual(stop1Start + 1e-9);
  });

  it('places critical items at the doors of a part-empty vehicle', () => {
    const v = mkVehicle({ innerHeightM: 1 });
    const ctx = ctxWith(ALL_RULES);
    const units = [mkUnit(), mkUnit(), mkUnit(mkItem({ id: 'C', priority: 'CRITICAL' }))];
    const r = packSingle(sortUnits(units, v, ctx), v, ctx);
    const crit = r.state.placed.find((p) => p.unit.item.priority === 'CRITICAL')!;
    expect(crit.x + crit.l).toBeCloseTo(10);
  });

  it('builds a load sequence where supporting boxes load first', () => {
    const v = mkVehicle({ innerLengthM: 1, innerWidthM: 1, innerHeightM: 3 });
    const units = Array.from({ length: 3 }, () => mkUnit(mkItem({ weightKg: 10 })));
    const r = packSingle(units, v, ctxWith(ALL_RULES));
    const steps = loadSequence(r.state.placed);
    const byZ = r.state.placed.map((p, i) => ({ z: p.z, step: steps[i]! })).sort((a, b) => a.z - b.z);
    expect(byZ.map((s) => s.step)).toEqual([1, 2, 3]);
    expect(describePosition(r.state.placed[0]!, v)).toMatch(/bottom layer/);
  });
});

describe('baseline and improvement', () => {
  it('baseline loads in entered order and counts rule violations', () => {
    const v = mkVehicle({ innerHeightM: 2 });
    const units = [
      mkUnit(mkItem({ id: 'G', fragile: true, weightKg: 5 })),
      ...Array.from({ length: 30 }, () => mkUnit()),
    ];
    const r = baselinePack(units, v, ctxWith(ALL_RULES));
    expect(r.state.placed[0]!.unit.item.id).toBe('G');
    expect(r.violations.get('fragile')).toBeGreaterThan(0);
  });

  it('improve is deterministic for a fixed seed and iteration cap', () => {
    const v = vehicles.find((x) => x.id === 'TRUCK_19FT')!;
    const units = expandLines(scenarios.find((s) => s.id === 'ecom-4-stop')!.lines.slice(0, 3), items);
    const ctx = ctxWith(freightTypes.find((f) => f.id === 'ECOMMERCE_MULTIDROP')!.rules);
    const opts = { maxIterations: 6, seed: 7, timeBudgetMs: 60_000 };
    expect(improve(units, v, ctx, opts).plan.placements).toEqual(
      improve(units, v, ctx, opts).plan.placements,
    );
  });
});

describe('multi-vehicle', () => {
  it('opens more vehicles until everything is loaded', () => {
    const v = mkVehicle({ innerLengthM: 2, innerWidthM: 1, innerHeightM: 1 });
    const units = Array.from({ length: 5 }, () => mkUnit(mkItem({ weightKg: 10 })));
    const f = packFleet(units, v, ctxWith(ALL_RULES), { maxIterations: 2 });
    expect(f.vehicles).toHaveLength(3);
    expect(f.unplaced).toHaveLength(0);
    expect(f.loadedUnits).toBe(5);
  });

  it('ranks vehicle mixes by cost', () => {
    const small = mkVehicle({
      id: 'S',
      name: 'Small',
      innerLengthM: 2,
      innerWidthM: 1,
      innerHeightM: 1,
      costPerKmInr: 10,
      fixedTripCostInr: 100,
    });
    const big = mkVehicle({
      id: 'B',
      name: 'Big',
      innerLengthM: 6,
      innerWidthM: 1,
      innerHeightM: 1,
      costPerKmInr: 15,
      fixedTripCostInr: 200,
    });
    const units = Array.from({ length: 6 }, () => mkUnit(mkItem({ weightKg: 10 })));
    const options = cheapestMix(units, [small, big], ctxWith(ALL_RULES), { maxIterations: 2 });
    expect(options[0]!.label).toBe('1 × Big');
    const costs = options.map((o) => o.totalCostInr);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
  });
});

describe('seed scenarios', () => {
  it.each(scenarios.map((s) => [s.id, s] as const))(
    '%s: optimized beats the manual baseline',
    (_id, sc) => {
      const v = vehicles.find((x) => x.id === sc.vehicleId)!;
      const rules = freightTypes.find((f) => f.id === sc.freightType)!.rules;
      const r = planLoad({
        lines: sc.lines,
        items,
        vehicle: v,
        enabledRules: rules,
        hazmat: hazmatMatrix,
        options: { maxIterations: 8, seed: 1, timeBudgetMs: 60_000 },
      });
      expect(r.optimized.unplaced).toHaveLength(0);
      expect(r.optimized.avgVolumeFillPct).toBeGreaterThan(r.baseline.avgVolumeFillPct);
      expect(r.savings.vehicles).toBeGreaterThanOrEqual(1);
      expect(r.savings.costInr).toBeGreaterThan(0);
      expect(r.savings.co2Kg).toBeGreaterThan(0);
    },
    60_000,
  );
});
