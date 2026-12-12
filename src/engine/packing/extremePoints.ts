/**
 * Extreme-point bookkeeping (Crainic, Perboli & Tadei, 2008).
 * After a box is placed, its three corner points (x+l, y, z), (x, y+w, z), (x, y, z+h) are
 * projected toward the walls along the other two axes, giving up to six new points; the raw
 * corners are kept too. Points that fall inside a placed box or outside the vehicle are pruned.
 */
import { EPS, pointInBox, projectDown, projectX, projectY } from './geometry';
import type { Box, PackState, Point3 } from './types';

const key = (p: Point3) => `${Math.round(p.x * 1000)}|${Math.round(p.y * 1000)}|${Math.round(p.z * 1000)}`;

export class ExtremePointSet {
  private points = new Map<string, Point3>();

  constructor(initial: Point3[] = [{ x: 0, y: 0, z: 0 }]) {
    for (const p of initial) this.add(p);
  }

  add(p: Point3) {
    const k = key(p);
    if (!this.points.has(k)) this.points.set(k, { x: p.x, y: p.y, z: p.z });
  }

  list(): Point3[] {
    return [...this.points.values()];
  }

  get size() {
    return this.points.size;
  }

  /** Update after `b` was placed (b must already be in s.placed). */
  update(b: Box, s: PackState, frontLimit = 0) {
    const L = s.vehicle.innerLengthM;
    const W = s.vehicle.innerWidthM;
    const H = s.vehicle.innerHeightM;
    const fresh = newPointsFor(b, s, frontLimit);
    for (const p of fresh) this.add(p);
    for (const [k, p] of this.points) {
      if (p.x >= L - EPS || p.y >= W - EPS || p.z >= H - EPS || pointInBox(p, b)) this.points.delete(k);
    }
  }
}

export function newPointsFor(b: Box, s: PackState, frontLimit = 0): Point3[] {
  const cx: Point3 = { x: b.x + b.l, y: b.y, z: b.z };
  const cy: Point3 = { x: b.x, y: b.y + b.w, z: b.z };
  const cz: Point3 = { x: b.x, y: b.y, z: b.z + b.h };
  return [
    cx,
    cy,
    cz,
    { ...cx, y: projectY(cx, s) },
    { ...cx, z: projectDown(cx, s) },
    { ...cy, x: projectX(cy, s, frontLimit) },
    { ...cy, z: projectDown(cy, s) },
    { ...cz, x: projectX(cz, s, frontLimit) },
    { ...cz, y: projectY(cz, s) },
  ];
}
