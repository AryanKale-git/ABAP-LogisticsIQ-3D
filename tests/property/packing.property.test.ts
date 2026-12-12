import fc from 'fast-check';
import { baselinePack } from '@/engine/packing/baseline';
import { buildContext } from '@/engine/packing/context';
import { overlaps } from '@/engine/packing/geometry';
import { packSingle } from '@/engine/packing/packer';
import type { PackUnit } from '@/engine/packing/types';
import type { Item, Rotation, Vehicle } from '@/types/domain';

const hazmat = { rules: [{ a: '3', b: '5.1', minSeparationM: 2, reason: 'test' }], uprightClasses: ['2.2'] };
const ALL_RULES = [
  'support',
  'fragile',
  'crushLimit',
  'heavyBottom',
  'orientation',
  'payload',
  'axleLoad',
  'temperature',
  'reeferAirflow',
  'hazmatSegregation',
  'multiDropLifo',
  'criticalNearDoor',
];

const itemArb = fc.record({
  l: fc.double({ min: 0.2, max: 1.6, noNaN: true }),
  w: fc.double({ min: 0.2, max: 1.2, noNaN: true }),
  h: fc.double({ min: 0.2, max: 1.4, noNaN: true }),
  weight: fc.double({ min: 1, max: 600, noNaN: true }),
  qty: fc.integer({ min: 1, max: 12 }),
  stackable: fc.boolean(),
  fragile: fc.boolean(),
  thisSideUp: fc.boolean(),
  rot: fc.constantFrom<Rotation[]>(['XY'], ['XY', 'YX'], ['ALL']),
  stop: fc.integer({ min: 1, max: 3 }),
  hazmat: fc.constantFrom<string | undefined>(undefined, '3', '5.1'),
  critical: fc.boolean(),
});
type ItemSpec = typeof itemArb extends fc.Arbitrary<infer T> ? T : never;

const vehicleArb = fc.record({
  L: fc.double({ min: 2, max: 8, noNaN: true }),
  W: fc.double({ min: 1.5, max: 2.5, noNaN: true }),
  H: fc.double({ min: 1.5, max: 2.7, noNaN: true }),
  payload: fc.integer({ min: 300, max: 15000 }),
  reefer: fc.boolean(),
});
type VehicleSpec = typeof vehicleArb extends fc.Arbitrary<infer T> ? T : never;

function build(specs: ItemSpec[]): PackUnit[] {
  const units: PackUnit[] = [];
  specs.forEach((s, i) => {
    const item: Item = {
      id: `I${i}`,
      sku: `P-${i}`,
      name: `Item ${i}`,
      lengthM: s.l,
      widthM: s.w,
      heightM: s.h,
      weightKg: s.weight,
      stackable: s.stackable,
      maxLoadOnTopKg: s.stackable ? s.weight * 2 : 0,
      fragile: s.fragile,
      thisSideUp: s.thisSideUp,
      allowedRotations: s.rot,
      tempClass: 'AMBIENT',
      valueInr: 1000,
      priority: s.critical ? 'CRITICAL' : 'NORMAL',
      ...(s.hazmat ? { hazmatClass: s.hazmat } : {}),
    };
    for (let q = 0; q < s.qty; q++)
      units.push({ uid: `${item.id}#${q}`, item, instance: q + 1, dropStop: s.stop });
  });
  return units;
}

function vehicleOf(v: VehicleSpec): Vehicle {
  return {
    id: 'PV',
    name: 'Property vehicle',
    kind: 'TRUCK',
    innerLengthM: v.L,
    innerWidthM: v.W,
    innerHeightM: v.H,
    maxPayloadKg: v.payload,
    costPerKmInr: 40,
    fixedTripCostInr: 1000,
    co2KgPerKm: 0.6,
    ...(v.reefer ? { reefer: { topClearanceM: 0.2, frontAirGapM: 0.1, rearDoorGapM: 0.1 } } : {}),
  };
}

describe('packing properties', () => {
  it('never overlaps, stays in bounds and within payload, for any rule subset', () => {
    fc.assert(
      fc.property(
        fc.array(itemArb, { minLength: 1, maxLength: 8 }),
        vehicleArb,
        fc.subarray(ALL_RULES),
        (specs, vs, rules) => {
          const v = vehicleOf(vs);
          const units = build(specs);
          const r = packSingle(units, v, buildContext(rules, hazmat));
          const ps = r.plan.placements;
          for (let i = 0; i < ps.length; i++) {
            const a = ps[i]!;
            expect(a.x).toBeGreaterThanOrEqual(-1e-6);
            expect(a.y).toBeGreaterThanOrEqual(-1e-6);
            expect(a.z).toBeGreaterThanOrEqual(-1e-6);
            expect(a.x + a.l).toBeLessThanOrEqual(v.innerLengthM + 1e-6);
            expect(a.y + a.w).toBeLessThanOrEqual(v.innerWidthM + 1e-6);
            expect(a.z + a.h).toBeLessThanOrEqual(v.innerHeightM + 1e-6);
            for (let j = i + 1; j < ps.length; j++) expect(overlaps(a, ps[j]!, 1e-5)).toBe(false);
          }
          const weight = r.state.placed.reduce((t, p) => t + p.unit.item.weightKg, 0);
          if (rules.includes('payload')) expect(weight).toBeLessThanOrEqual(v.maxPayloadKg + 1e-6);
          expect(ps.length + r.plan.unplaced.length).toBe(units.length);
          // Load steps are a permutation of 1..n.
          expect(ps.map((p) => p.loadStep).sort((x, y) => x - y)).toEqual(ps.map((_, k) => k + 1));
        },
      ),
      { numRuns: 120, seed: 42 },
    );
  });

  it('every enabled hard rule holds for every placed box', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { minLength: 1, maxLength: 6 }), vehicleArb, (specs, vs) => {
        const v = vehicleOf(vs);
        const r = packSingle(build(specs), v, buildContext(ALL_RULES, hazmat));
        for (const p of r.state.placed) {
          if (p.z > 1e-6) expect(p.supporters.length).toBeGreaterThan(0);
          for (const s of p.supporters) expect(r.state.placed[s.idx]!.unit.item.fragile).toBe(false);
          const cap = p.unit.item.stackable ? p.unit.item.maxLoadOnTopKg : 0;
          expect(p.loadOnTopKg).toBeLessThanOrEqual(cap + 1e-6);
          if (p.unit.item.thisSideUp) expect(p.h).toBeCloseTo(p.unit.item.heightM, 9);
          if (v.reefer) expect(p.z + p.h).toBeLessThanOrEqual(v.innerHeightM - v.reefer.topClearanceM + 1e-6);
        }
      }),
      { numRuns: 80, seed: 7 },
    );
  });

  it('the manual baseline never overlaps and respects payload', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { minLength: 1, maxLength: 8 }), vehicleArb, (specs, vs) => {
        const v = vehicleOf(vs);
        const r = baselinePack(build(specs), v, buildContext(ALL_RULES, hazmat));
        const ps = r.plan.placements;
        for (let i = 0; i < ps.length; i++)
          for (let j = i + 1; j < ps.length; j++) expect(overlaps(ps[i]!, ps[j]!, 1e-5)).toBe(false);
        const weight = r.state.placed.reduce((t, p) => t + p.unit.item.weightKg, 0);
        expect(weight).toBeLessThanOrEqual(v.maxPayloadKg + 1e-6);
      }),
      { numRuns: 80, seed: 3 },
    );
  });
});
