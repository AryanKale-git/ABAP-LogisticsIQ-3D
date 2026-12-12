import { tripCo2Kg, tripCostInr } from '@/engine/emissions/co2';
import { computeKpis, limitedBy } from '@/engine/packing/kpis';
import { axleLoads } from '@/engine/physics/axleLoad';
import { centreOfGravity } from '@/engine/physics/cog';
import { cand, mkItem, mkUnit, mkVehicle, stateWith } from './helpers';

describe('centre of gravity', () => {
  it('is the weighted mean of box centres', () => {
    const cog = centreOfGravity([
      { x: 0, y: 0, z: 0, l: 2, w: 2, h: 2, weightKg: 100 },
      { x: 8, y: 0, z: 0, l: 2, w: 2, h: 2, weightKg: 300 },
    ]);
    expect(cog.x).toBeCloseTo((1 * 100 + 9 * 300) / 400);
    expect(cog.totalKg).toBe(400);
    expect(centreOfGravity([]).totalKg).toBe(0);
  });
});

describe('axle loads (two-support beam)', () => {
  it('splits the load by lever arms', () => {
    const mid = axleLoads(10000, 6, 1, 11);
    expect(mid.axleGroupKg).toBeCloseTo(5000);
    expect(mid.kingpinKg).toBeCloseTo(5000);
    const front = axleLoads(10000, 1, 1, 11);
    expect(front.kingpinKg).toBeCloseTo(10000);
    expect(front.axleGroupKg).toBeCloseTo(0);
  });

  it('rejects an axle group in front of the kingpin', () => {
    expect(() => axleLoads(1000, 5, 5, 4)).toThrow();
  });
});

describe('emissions and cost', () => {
  it('scales CO₂ with load and adds fixed trip cost', () => {
    expect(tripCo2Kg(100, 1, 0)).toBeCloseTo(85);
    expect(tripCo2Kg(100, 1, 1)).toBeCloseTo(115);
    expect(tripCostInr(100, 50, 2000)).toBe(7000);
  });
});

describe('KPIs', () => {
  it('reports fill, limiting factor, COG, axle loads and cost per unit', () => {
    const v = mkVehicle({
      innerLengthM: 2,
      innerWidthM: 1,
      innerHeightM: 1,
      maxPayloadKg: 1000,
      kingpinPosM: 0,
      axleGroupPosM: 2,
    });
    const s = stateWith(v, [cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem({ weightKg: 900 })))]);
    const k = computeKpis(s.placed, v, 100, false);
    expect(k.volumeFillPct).toBeCloseTo(50);
    expect(k.weightFillPct).toBeCloseTo(90);
    expect(k.limitedBy).toBe('WEIGHT');
    expect(k.cogXM).toBeCloseTo(0.5);
    expect(k.kingpinKg).toBe(675);
    expect(k.axleGroupKg).toBe(225);
    expect(k.costPerUnitInr).toBe(7000);
  });

  it('classifies the binding constraint', () => {
    expect(limitedBy(0.9, 0.9, false)).toBe('BOTH');
    expect(limitedBy(0.9, 0.2, false)).toBe('SPACE');
    expect(limitedBy(0.3, 0.2, false)).toBe('NONE');
    expect(limitedBy(0.3, 0.6, true)).toBe('WEIGHT');
  });
});
