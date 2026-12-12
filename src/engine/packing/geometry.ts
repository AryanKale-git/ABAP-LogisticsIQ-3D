import type { Box, Candidate, PackState, Point3, SupportInfo } from './types';

export const EPS = 1e-6;
/** Width of an x-bucket in the spatial grid (m). */
export const GRID_CELL_M = 0.5;

export const volume = (b: Box) => b.l * b.w * b.h;

/** Strict 3D intersection (touching faces do not overlap). */
export function overlaps(a: Box, b: Box, eps = EPS): boolean {
  return (
    a.x < b.x + b.l - eps &&
    b.x < a.x + a.l - eps &&
    a.y < b.y + b.w - eps &&
    b.y < a.y + a.w - eps &&
    a.z < b.z + b.h - eps &&
    b.z < a.z + a.h - eps
  );
}

/** Overlap area of the two footprints in the x-y plane. */
export function footprintOverlap(a: Box, b: Box): number {
  const dx = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x);
  const dy = Math.min(a.y + a.w, b.y + b.w) - Math.max(a.y, b.y);
  return dx > EPS && dy > EPS ? dx * dy : 0;
}

/** Smallest horizontal (x-y) distance between two boxes; 0 if footprints touch or overlap. */
export function horizontalGap(a: Box, b: Box): number {
  const gx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.l, b.x + b.l));
  const gy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.w, b.y + b.w));
  return Math.hypot(gx, gy);
}

/** Point lies inside the box, including its min faces, excluding its max faces. */
export function pointInBox(p: Point3, b: Box, eps = EPS): boolean {
  return (
    p.x >= b.x - eps &&
    p.x < b.x + b.l - eps &&
    p.y >= b.y - eps &&
    p.y < b.y + b.w - eps &&
    p.z >= b.z - eps &&
    p.z < b.z + b.h - eps
  );
}

export function insideContainer(b: Box, L: number, W: number, H: number, eps = EPS): boolean {
  return (
    b.x >= -eps &&
    b.y >= -eps &&
    b.z >= -eps &&
    b.x + b.l <= L + eps &&
    b.y + b.w <= W + eps &&
    b.z + b.h <= H + eps
  );
}

// ---------------------------------------------------------------------------
// Spatial grid over x, so overlap and support queries only look at nearby boxes
// ---------------------------------------------------------------------------

export function cellRange(x0: number, x1: number): [number, number] {
  return [Math.floor(x0 / GRID_CELL_M), Math.floor((x1 - EPS) / GRID_CELL_M)];
}

export function gridInsert(grid: Map<number, number[]>, b: Box, idx: number) {
  const [c0, c1] = cellRange(b.x, b.x + b.l);
  for (let c = c0; c <= c1; c++) {
    const list = grid.get(c);
    if (list) list.push(idx);
    else grid.set(c, [idx]);
  }
}

/** Indices of placed boxes whose x-range may intersect [x0, x1). */
export function nearby(s: PackState, x0: number, x1: number): number[] {
  const [c0, c1] = cellRange(x0, x1);
  if (c0 === c1) return s.grid.get(c0) ?? [];
  const seen = new Set<number>();
  for (let c = c0; c <= c1; c++) for (const i of s.grid.get(c) ?? []) seen.add(i);
  return [...seen];
}

export function collides(b: Box, s: PackState): boolean {
  // Duplicates across cells are harmless here, so skip the de-duplication nearby() does.
  const [c0, c1] = cellRange(b.x, b.x + b.l);
  for (let c = c0; c <= c1; c++) {
    const list = s.grid.get(c);
    if (list) for (const i of list) if (overlaps(b, s.placed[i]!)) return true;
  }
  return false;
}

/** Support under a candidate: which boxes it rests on and how much of its base is carried. */
export function getSupport(c: Candidate, s: PackState): SupportInfo {
  if (c.support) return c.support;
  if (c.z <= EPS) {
    c.support = { supportedFraction: 1, supporters: [], onFloor: true };
    return c.support;
  }
  const base = c.l * c.w;
  const raw: { idx: number; area: number }[] = [];
  let area = 0;
  for (const i of nearby(s, c.x, c.x + c.l)) {
    const p = s.placed[i]!;
    if (Math.abs(p.z + p.h - c.z) > 1e-4) continue;
    const a = footprintOverlap(c, p);
    if (a > 0) {
      raw.push({ idx: i, area: a });
      area += a;
    }
  }
  c.support = {
    supportedFraction: base > 0 ? Math.min(1, area / base) : 0,
    supporters: raw.map((r) => ({ idx: r.idx, share: area > 0 ? r.area / area : 0 })),
    onFloor: false,
  };
  return c.support;
}

/** Highest top face under point (x, y) at or below z. 0 = floor. */
export function projectDown(p: Point3, s: PackState): number {
  let best = 0;
  for (const i of nearby(s, p.x, p.x + EPS * 2)) {
    const b = s.placed[i]!;
    const top = b.z + b.h;
    if (
      top <= p.z + EPS &&
      top > best &&
      p.x >= b.x - EPS &&
      p.x < b.x + b.l - EPS &&
      p.y >= b.y - EPS &&
      p.y < b.y + b.w - EPS
    )
      best = top;
  }
  return best;
}

/** Largest y + w of boxes behind (lower y than) the point. 0 = side wall. */
export function projectY(p: Point3, s: PackState): number {
  let best = 0;
  for (const i of nearby(s, p.x, p.x + EPS * 2)) {
    const b = s.placed[i]!;
    const edge = b.y + b.w;
    if (
      edge <= p.y + EPS &&
      edge > best &&
      p.x >= b.x - EPS &&
      p.x < b.x + b.l - EPS &&
      p.z >= b.z - EPS &&
      p.z < b.z + b.h - EPS
    )
      best = edge;
  }
  return best;
}

/** Largest x + l of boxes in front of (lower x than) the point. `floorX` = front limit. */
export function projectX(p: Point3, s: PackState, floorX = 0): number {
  let best = floorX;
  for (const b of s.placed) {
    const edge = b.x + b.l;
    if (
      edge <= p.x + EPS &&
      edge > best &&
      p.y >= b.y - EPS &&
      p.y < b.y + b.w - EPS &&
      p.z >= b.z - EPS &&
      p.z < b.z + b.h - EPS
    )
      best = edge;
  }
  return best;
}
