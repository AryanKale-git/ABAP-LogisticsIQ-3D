/**
 * Physical load sequence. The packer's placement order is not always loadable (a box may be
 * placed before the box it rests on is "reachable"), so steps are rebuilt with a topological
 * sort: a box is ready once everything under it is loaded; among ready boxes the one nearest the
 * front wall (then lowest, then leftmost) goes next, since loading happens from the rear doors.
 */
import type { Vehicle } from '@/types/domain';
import type { Box, PlacedBox } from './types';

export function loadSequence(placed: PlacedBox[]): number[] {
  const n = placed.length;
  const remainingDeps = placed.map((p) => new Set(p.supporters.map((s) => s.idx)).size);
  const dependants: number[][] = placed.map(() => []);
  placed.forEach((p, i) => {
    for (const idx of new Set(p.supporters.map((s) => s.idx))) dependants[idx]!.push(i);
  });
  const ready: number[] = [];
  for (let i = 0; i < n; i++) if (remainingDeps[i] === 0) ready.push(i);
  const key = (i: number) => {
    const p = placed[i]!;
    return Math.round(p.x * 20) * 1e6 + Math.round(p.z * 100) * 1e3 + Math.round(p.y * 100);
  };
  const order: number[] = [];
  while (ready.length) {
    let best = 0;
    for (let k = 1; k < ready.length; k++) if (key(ready[k]!) < key(ready[best]!)) best = k;
    const i = ready.splice(best, 1)[0]!;
    order.push(i);
    for (const d of dependants[i]!) if (--remainingDeps[d]! === 0) ready.push(d);
  }
  // Safety net: should never trigger because supporters are always placed first.
  if (order.length < n) for (let i = 0; i < n; i++) if (!order.includes(i)) order.push(i);
  const steps = new Array<number>(n);
  order.forEach((idx, s) => (steps[idx] = s + 1));
  return steps;
}

/** Loader-friendly position text, e.g. "front-left, bottom layer". */
export function describePosition(b: Box, v: Vehicle): string {
  const cx = (b.x + b.l / 2) / v.innerLengthM;
  const cy = (b.y + b.w / 2) / v.innerWidthM;
  const along = cx < 1 / 3 ? 'front' : cx < 2 / 3 ? 'middle' : 'rear';
  const side = cy < 0.4 ? 'left' : cy > 0.6 ? 'right' : 'centre';
  const layer =
    b.z < 0.02
      ? 'bottom layer'
      : b.z + b.h > v.innerHeightM - 0.35
        ? 'top layer'
        : `stacked at ${b.z.toFixed(2)} m`;
  return `${along}-${side}, ${layer}`;
}
