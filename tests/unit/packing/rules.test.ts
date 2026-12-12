import {
  axleLoadRule,
  boundsRule,
  criticalNearDoorRule,
  crushLimitRule,
  fragileRule,
  hazmatSegregationRule,
  heavyBottomRule,
  multiDropLifoRule,
  noOverlapRule,
  orientationRule,
  payloadRule,
  reeferAirflowRule,
  supportRule,
  temperatureRule,
} from '@/engine/packing/rules';
import { requiredSeparation } from '@/engine/packing/rules/hazmatSegregation';
import { orientationsFor } from '@/engine/packing/rules/orientation';
import { ALL_RULES, cand, ctxWith, hazmat, mkItem, mkUnit, mkVehicle, stateWith } from './helpers';

const ctx = ctxWith(ALL_RULES);
const reefer = { topClearanceM: 0.25, frontAirGapM: 0.1, rearDoorGapM: 0.1 };

describe('bounds', () => {
  it('rejects boxes outside the cargo space', () => {
    const s = stateWith(mkVehicle());
    expect(boundsRule.check!(cand({ x: 0, y: 0, z: 0 }), s, ctx).ok).toBe(true);
    expect(boundsRule.check!(cand({ x: 9.5, y: 0, z: 0 }), s, ctx).ok).toBe(false);
    expect(boundsRule.check!(cand({ x: 0, y: 0, z: 1.5 }), s, ctx).ok).toBe(false);
  });

  it('rejects boxes that cross a bulkhead and tags the compartment', () => {
    const v = mkVehicle({
      compartments: [
        { id: 'A', fromM: 0, toM: 5, tempClass: 'AMBIENT' },
        { id: 'B', fromM: 5, toM: 10, tempClass: 'FROZEN_FOOD' },
      ],
    });
    const s = stateWith(v);
    expect(boundsRule.check!(cand({ x: 4.5, y: 0, z: 0 }), s, ctx).ok).toBe(false);
    const c = cand({ x: 5, y: 0, z: 0 });
    expect(boundsRule.check!(c, s, ctx).ok).toBe(true);
    expect(c.compartment?.id).toBe('B');
  });
});

describe('noOverlap', () => {
  it('rejects a box overlapping a placed one', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 })]);
    expect(noOverlapRule.check!(cand({ x: 0.5, y: 0, z: 0 }), s, ctx).ok).toBe(false);
    expect(noOverlapRule.check!(cand({ x: 1, y: 0, z: 0 }), s, ctx).ok).toBe(true);
  });
});

describe('support', () => {
  it('needs 75% of the base supported', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 })]);
    expect(supportRule.check!(cand({ x: 0.2, y: 0, z: 1 }), s, ctx).ok).toBe(true);
    expect(supportRule.check!(cand({ x: 0.5, y: 0, z: 1 }), s, ctx).ok).toBe(false);
  });

  it('respects a configured threshold', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 })]);
    const relaxed = ctxWith(['support'], { minSupportFraction: 0.5 });
    expect(supportRule.check!(cand({ x: 0.5, y: 0, z: 1 }), s, relaxed).ok).toBe(true);
  });
});

describe('fragile', () => {
  it('rejects anything on top of a fragile item', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem({ fragile: true })))]);
    expect(fragileRule.check!(cand({ x: 0, y: 0, z: 1 }), s, ctx).ok).toBe(false);
    expect(fragileRule.check!(cand({ x: 1, y: 0, z: 0 }), s, ctx).ok).toBe(true);
  });
});

describe('crushLimit', () => {
  it('enforces max load on top through the whole stack', () => {
    const bottom = mkUnit(mkItem({ id: 'B', maxLoadOnTopKg: 150 }));
    const s = stateWith(mkVehicle({ innerHeightM: 3 }), [
      cand({ x: 0, y: 0, z: 0 }, bottom),
      cand({ x: 0, y: 0, z: 1 }),
    ]);
    // The bottom box already carries 100 kg; another 100 kg on the middle box makes 200 kg.
    expect(crushLimitRule.check!(cand({ x: 0, y: 0, z: 2 }), s, ctx).ok).toBe(false);
    expect(
      crushLimitRule.check!(cand({ x: 0, y: 0, z: 2 }, mkUnit(mkItem({ weightKg: 40 }))), s, ctx).ok,
    ).toBe(true);
  });

  it('treats non-stackable items as carrying nothing', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem({ stackable: false })))]);
    expect(
      crushLimitRule.check!(cand({ x: 0, y: 0, z: 1 }, mkUnit(mkItem({ weightKg: 1 }))), s, ctx).ok,
    ).toBe(false);
  });
});

describe('heavyBottom', () => {
  it('penalises heavy over light but never rejects', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem({ weightKg: 10 })))]);
    const heavy = heavyBottomRule.check!(
      cand({ x: 0, y: 0, z: 1 }, mkUnit(mkItem({ weightKg: 100 }))),
      s,
      ctx,
    );
    expect(heavy.ok).toBe(true);
    expect(heavy.penalty).toBeGreaterThan(0);
    const light = heavyBottomRule.check!(cand({ x: 0, y: 0, z: 1 }, mkUnit(mkItem({ weightKg: 5 }))), s, ctx);
    expect(light.penalty ?? 0).toBe(0);
  });

  it('reports heavy-over-light stacks as a warning', () => {
    const s = stateWith(mkVehicle(), [
      cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem({ weightKg: 10 }))),
      cand({ x: 0, y: 0, z: 1 }, mkUnit(mkItem({ weightKg: 100 }))),
    ]);
    expect(heavyBottomRule.finalize!(s, ctx)).toHaveLength(1);
  });
});

describe('orientation', () => {
  it('keeps this-side-up items upright', () => {
    const item = mkItem({ lengthM: 1, widthM: 0.5, heightM: 2, thisSideUp: true });
    const dims = orientationsFor(item, ctx);
    expect(dims.every((d) => d[2] === 2)).toBe(true);
    expect(dims).toHaveLength(2);
    const s = stateWith(mkVehicle({ innerHeightM: 3 }));
    expect(
      orientationRule.check!(cand({ x: 0, y: 0, z: 0, l: 2, w: 0.5, h: 1 }, mkUnit(item)), s, ctx).ok,
    ).toBe(false);
  });

  it('allows all six orientations for ALL rotation without this-side-up', () => {
    expect(orientationsFor(mkItem({ lengthM: 1, widthM: 2, heightM: 3 }), ctx)).toHaveLength(6);
  });

  it('honours XY-only', () => {
    const item = mkItem({ lengthM: 1, widthM: 2, heightM: 3, allowedRotations: ['XY'] });
    expect(orientationsFor(item, ctx)).toEqual([[1, 2, 3]]);
  });

  it('allows every orientation when the rule is switched off', () => {
    const item = mkItem({ lengthM: 1, widthM: 2, heightM: 3, allowedRotations: ['XY'], thisSideUp: true });
    expect(orientationsFor(item, ctxWith([]))).toHaveLength(6);
  });
});

describe('payload', () => {
  it('rejects once the payload would be exceeded', () => {
    const s = stateWith(mkVehicle({ maxPayloadKg: 150 }), [cand({ x: 0, y: 0, z: 0 })]);
    expect(payloadRule.check!(cand({ x: 1, y: 0, z: 0 }), s, ctx).ok).toBe(false);
    expect(payloadRule.check!(cand({ x: 1, y: 0, z: 0 }, mkUnit(mkItem({ weightKg: 50 }))), s, ctx).ok).toBe(
      true,
    );
  });
});

describe('axleLoad', () => {
  const v = mkVehicle({ kingpinPosM: 1, axleGroupPosM: 9, maxKingpinKg: 500, maxAxleGroupKg: 5000 });

  it('warns when the front support is overloaded', () => {
    const s = stateWith(v, [cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem({ weightKg: 2000 })))]);
    expect(axleLoadRule.finalize!(s, ctx).join(' ')).toMatch(/Front support overloaded/);
  });

  it('is quiet for a balanced load', () => {
    expect(axleLoadRule.finalize!(stateWith(v, [cand({ x: 6.5, y: 0, z: 0 })]), ctx)).toEqual([]);
  });
});

describe('temperature', () => {
  const frozen = mkUnit(mkItem({ tempClass: 'FROZEN_FOOD' }));

  it('keeps items in a compatible compartment', () => {
    const v = mkVehicle({
      reefer,
      compartments: [
        { id: 'A', fromM: 0, toM: 5, tempClass: 'FROZEN_FOOD' },
        { id: 'B', fromM: 5, toM: 10, tempClass: 'CHILLED_FOOD' },
      ],
    });
    const s = stateWith(v);
    expect(temperatureRule.check!(cand({ x: 0, y: 0, z: 0 }, frozen), s, ctx).ok).toBe(true);
    expect(temperatureRule.check!(cand({ x: 6, y: 0, z: 0 }, frozen), s, ctx).ok).toBe(false);
  });

  it('needs a reefer for chilled goods unless they ride in a passive shipper', () => {
    const s = stateWith(mkVehicle());
    const loose = mkUnit(mkItem({ tempClass: 'REFRIGERATED' }));
    const shipper = mkUnit(mkItem({ tempClass: 'REFRIGERATED', packaging: 'VACCINE_SHIPPER' }));
    expect(temperatureRule.check!(cand({ x: 0, y: 0, z: 0 }, loose), s, ctx).ok).toBe(false);
    expect(temperatureRule.check!(cand({ x: 0, y: 0, z: 0 }, shipper), s, ctx).ok).toBe(true);
  });

  it('never mixes incompatible classes without a bulkhead', () => {
    const s = stateWith(mkVehicle({ reefer }), [cand({ x: 0, y: 0, z: 0 }, frozen)]);
    const chilled = mkUnit(mkItem({ tempClass: 'CHILLED_FOOD' }));
    expect(temperatureRule.check!(cand({ x: 2, y: 0, z: 0 }, chilled), s, ctx).ok).toBe(false);
    expect(
      temperatureRule.check!(cand({ x: 2, y: 0, z: 0 }, mkUnit(mkItem({ tempClass: 'FROZEN_FOOD' }))), s, ctx)
        .ok,
    ).toBe(true);
  });
});

describe('reeferAirflow', () => {
  it('keeps the load line and air gaps free', () => {
    const s = stateWith(mkVehicle({ reefer }));
    expect(reeferAirflowRule.check!(cand({ x: 0.1, y: 0, z: 0 }), s, ctx).ok).toBe(true);
    expect(reeferAirflowRule.check!(cand({ x: 0, y: 0, z: 0 }), s, ctx).ok).toBe(false);
    expect(reeferAirflowRule.check!(cand({ x: 8.95, y: 0, z: 0 }), s, ctx).ok).toBe(false);
    expect(reeferAirflowRule.check!(cand({ x: 1, y: 0, z: 0.8 }), s, ctx).ok).toBe(false);
  });

  it('does nothing for non-reefer vehicles', () => {
    expect(reeferAirflowRule.check!(cand({ x: 0, y: 0, z: 0 }), stateWith(mkVehicle()), ctx).ok).toBe(true);
  });
});

describe('hazmatSegregation', () => {
  const flammable = mkItem({ id: 'F', sku: 'H-3', hazmatClass: '3' });
  const oxidiser = mkItem({ id: 'O', sku: 'H-51', hazmatClass: '5.1' });

  it('reads the matrix', () => {
    expect(requiredSeparation(flammable, oxidiser, hazmat)).toBe(3);
    expect(requiredSeparation(mkItem(), mkItem(), hazmat)).toBeUndefined();
    expect(requiredSeparation(mkItem({ hazmatClass: '1' }), mkItem({ id: 'other' }), hazmat)).toBeNull();
    expect(
      requiredSeparation(mkItem({ hazmatClass: '6.1' }), mkItem({ tempClass: 'FROZEN_FOOD' }), hazmat),
    ).toBeNull();
  });

  it('keeps flammables 3 m from oxidisers', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 }, mkUnit(flammable))]);
    expect(hazmatSegregationRule.check!(cand({ x: 2, y: 0, z: 0 }, mkUnit(oxidiser)), s, ctx).ok).toBe(false);
    expect(hazmatSegregationRule.check!(cand({ x: 4, y: 0, z: 0 }, mkUnit(oxidiser)), s, ctx).ok).toBe(true);
  });

  it('keeps gas cylinders upright', () => {
    const cyl = mkUnit(mkItem({ lengthM: 0.25, widthM: 0.25, heightM: 1.4, hazmatClass: '2.2' }));
    const s = stateWith(mkVehicle());
    expect(
      hazmatSegregationRule.check!(cand({ x: 0, y: 0, z: 0, l: 1.4, w: 0.25, h: 0.25 }, cyl), s, ctx).ok,
    ).toBe(false);
    expect(hazmatSegregationRule.check!(cand({ x: 0, y: 0, z: 0 }, cyl), s, ctx).ok).toBe(true);
  });
});

describe('multiDropLifo', () => {
  it('keeps later stops deeper than earlier stops', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem(), 2))]);
    // Stop 1 between stop 2 and the doors: correct.
    expect(multiDropLifoRule.check!(cand({ x: 1, y: 0, z: 0 }, mkUnit(mkItem(), 1)), s, ctx).ok).toBe(true);
    // Stop 3 between stop 2 and the doors would block stop 2.
    expect(multiDropLifoRule.check!(cand({ x: 1, y: 0, z: 0 }, mkUnit(mkItem(), 3)), s, ctx).ok).toBe(false);
  });

  it('rejects an earlier stop placed deeper than a later stop', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 5, y: 0, z: 0 }, mkUnit(mkItem(), 2))]);
    expect(multiDropLifoRule.check!(cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem(), 1)), s, ctx).ok).toBe(false);
  });
});

describe('criticalNearDoor', () => {
  const crit = mkUnit(mkItem({ priority: 'CRITICAL' }));

  it('penalises distance from the doors for critical items only', () => {
    const s = stateWith(mkVehicle());
    const far = criticalNearDoorRule.check!(cand({ x: 0, y: 0, z: 0 }, crit), s, ctx).penalty ?? 0;
    const near = criticalNearDoorRule.check!(cand({ x: 9, y: 0, z: 0 }, crit), s, ctx).penalty ?? 0;
    expect(far).toBeGreaterThan(near);
    expect(criticalNearDoorRule.check!(cand({ x: 0, y: 0, z: 0 }), s, ctx).penalty ?? 0).toBe(0);
  });

  it('warns when a critical item ends up far from the doors', () => {
    expect(
      criticalNearDoorRule.finalize!(stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 }, crit)]), ctx),
    ).toHaveLength(1);
  });
});
