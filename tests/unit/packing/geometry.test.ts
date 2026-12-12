import { ExtremePointSet } from '@/engine/packing/extremePoints';
import {
  footprintOverlap,
  getSupport,
  horizontalGap,
  insideContainer,
  overlaps,
  pointInBox,
  projectDown,
  volume,
} from '@/engine/packing/geometry';
import { commit } from '@/engine/packing/packer';
import { cand, mkItem, mkUnit, mkVehicle, stateWith } from './helpers';

const box = (x: number, y: number, z: number, l = 1, w = 1, h = 1) => ({ x, y, z, l, w, h });

describe('geometry', () => {
  it('detects overlap but not touching faces', () => {
    expect(overlaps(box(0, 0, 0), box(0.5, 0.5, 0.5))).toBe(true);
    expect(overlaps(box(0, 0, 0), box(1, 0, 0))).toBe(false);
    expect(overlaps(box(0, 0, 0), box(0, 0, 1))).toBe(false);
  });

  it('computes volume, footprint overlap and horizontal gap', () => {
    expect(volume(box(0, 0, 0, 2, 3, 4))).toBe(24);
    expect(footprintOverlap(box(0, 0, 0), box(0.5, 0.5, 3))).toBeCloseTo(0.25);
    expect(horizontalGap(box(0, 0, 0), box(4, 0, 0))).toBeCloseTo(3);
    expect(horizontalGap(box(0, 0, 0), box(4, 5, 0))).toBeCloseTo(5);
    expect(horizontalGap(box(0, 0, 0), box(0.5, 0, 2))).toBe(0);
  });

  it('checks containment and points', () => {
    expect(insideContainer(box(9, 1, 1), 10, 2, 2)).toBe(true);
    expect(insideContainer(box(9.5, 0, 0), 10, 2, 2)).toBe(false);
    expect(pointInBox({ x: 0, y: 0, z: 0 }, box(0, 0, 0))).toBe(true);
    expect(pointInBox({ x: 1, y: 0, z: 0 }, box(0, 0, 0))).toBe(false);
  });

  it('computes support fractions and supporters', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 })]);
    const full = getSupport(cand({ x: 0, y: 0, z: 1 }), s);
    expect(full.supportedFraction).toBeCloseTo(1);
    expect(full.supporters).toHaveLength(1);
    expect(getSupport(cand({ x: 0.5, y: 0, z: 1 }), s).supportedFraction).toBeCloseTo(0.5);
    expect(getSupport(cand({ x: 3, y: 0, z: 0 }), s).onFloor).toBe(true);
  });

  it('projects points down onto the highest top face', () => {
    const s = stateWith(mkVehicle(), [cand({ x: 0, y: 0, z: 0 }, mkUnit(mkItem({ heightM: 0.5 })))]);
    expect(projectDown({ x: 0.5, y: 0.5, z: 1.8 }, s)).toBeCloseTo(0.5);
    expect(projectDown({ x: 3, y: 0.5, z: 1.8 }, s)).toBe(0);
  });
});

describe('ExtremePointSet', () => {
  it('spawns corner points and prunes the one now inside the box', () => {
    const s = stateWith(mkVehicle());
    const eps = new ExtremePointSet();
    const c = cand({ x: 0, y: 0, z: 0 });
    commit(c, s);
    eps.update(c, s);
    const keys = eps.list().map((p) => `${p.x},${p.y},${p.z}`);
    expect(keys).toEqual(expect.arrayContaining(['1,0,0', '0,1,0', '0,0,1']));
    expect(keys).not.toContain('0,0,0');
  });

  it('drops points outside the vehicle', () => {
    const v = mkVehicle({ innerLengthM: 1 });
    const s = stateWith(v);
    const eps = new ExtremePointSet();
    const c = cand({ x: 0, y: 0, z: 0 });
    commit(c, s);
    eps.update(c, s);
    expect(eps.list().some((p) => p.x >= 1)).toBe(false);
  });
});
