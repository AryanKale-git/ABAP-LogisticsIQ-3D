/**
 * A 2-D (side view) version of the extreme-point heuristic the 3-D packer uses, small enough to
 * animate on the Learn page. Boxes are placed in the given order at the lowest, then front-most
 * free extreme point; each placement spawns two new points (to the right of and on top of the box).
 */
export interface Rect {
  w: number;
  h: number;
}
export interface Placed extends Rect {
  x: number;
  y: number;
}
export interface PackStep {
  placed: Placed | null;
  /** Extreme points available before this box was placed. */
  pointsBefore: [number, number][];
  /** The point chosen (null when the box did not fit). */
  chosen: [number, number] | null;
}

const overlaps = (a: Placed, b: Placed) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Supported means it sits on the floor or at least half its width rests on boxes below. */
function supported(r: Placed, boxes: Placed[]): boolean {
  if (r.y === 0) return true;
  let under = 0;
  for (const b of boxes) {
    if (Math.abs(b.y + b.h - r.y) > 1e-9) continue;
    under += Math.max(0, Math.min(r.x + r.w, b.x + b.w) - Math.max(r.x, b.x));
  }
  return under >= r.w * 0.5 - 1e-9;
}

export function packExtremePoints2d(width: number, height: number, items: Rect[]): PackStep[] {
  let points: [number, number][] = [[0, 0]];
  const boxes: Placed[] = [];
  const steps: PackStep[] = [];
  for (const it of items) {
    const sorted = [...points].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    let chosen: [number, number] | null = null;
    let rect: Placed | null = null;
    for (const p of sorted) {
      const r = { x: p[0], y: p[1], w: it.w, h: it.h };
      if (r.x + r.w > width + 1e-9 || r.y + r.h > height + 1e-9) continue;
      if (boxes.some((b) => overlaps(r, b))) continue;
      if (!supported(r, boxes)) continue;
      chosen = p;
      rect = r;
      break;
    }
    steps.push({ placed: rect, pointsBefore: points, chosen });
    if (!rect || !chosen) continue;
    boxes.push(rect);
    const c = chosen;
    const next: [number, number][] = points.filter((p) => p !== c);
    next.push([rect.x + rect.w, rect.y], [rect.x, rect.y + rect.h]);
    // Drop points that now sit inside a box or duplicate another point.
    points = next.filter(
      (p, i) =>
        !boxes.some((b) => p[0] >= b.x && p[0] < b.x + b.w && p[1] >= b.y && p[1] < b.y + b.h) &&
        next.findIndex((q) => q[0] === p[0] && q[1] === p[1]) === i,
    );
  }
  return steps;
}
