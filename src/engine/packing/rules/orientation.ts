import type { Item } from '@/types/domain';
import { OK, type PackContext, type PackRule } from '../types';

export type Dims = [number, number, number];

const cache = new WeakMap<PackContext, WeakMap<Item, Dims[]>>();

/** Orientations (l, w, h) the packer may try for an item, given the enabled rules. Memoized. */
export function orientationsFor(item: Item, ctx: PackContext): Dims[] {
  let perCtx = cache.get(ctx);
  if (!perCtx) cache.set(ctx, (perCtx = new WeakMap()));
  let dims = perCtx.get(item);
  if (!dims) perCtx.set(item, (dims = computeOrientations(item, ctx)));
  return dims;
}

function computeOrientations(item: Item, ctx: PackContext): Dims[] {
  const { lengthM: L, widthM: W, heightM: H } = item;
  const all: Dims[] = [
    [L, W, H],
    [W, L, H],
    [L, H, W],
    [H, L, W],
    [W, H, L],
    [H, W, L],
  ];
  const upright =
    ctx.enabled.has('hazmatSegregation') &&
    !!item.hazmatClass &&
    ctx.hazmat.uprightClasses.includes(item.hazmatClass);
  let out: Dims[];
  if (!ctx.enabled.has('orientation')) out = upright ? all.slice(0, 2) : all;
  else {
    const allowed = new Set(item.allowedRotations);
    const canTip = allowed.has('ALL') && !item.thisSideUp && !upright;
    if (canTip) out = all;
    else {
      out = [];
      if (allowed.has('XY') || allowed.has('ALL')) out.push(all[0]!);
      if (allowed.has('YX') || allowed.has('ALL')) out.push(all[1]!);
      if (out.length === 0) out.push(all[0]!);
    }
  }
  // Drop duplicates (cubes, square footprints).
  const seen = new Set<string>();
  return out.filter((d) => {
    const k = d.map((v) => v.toFixed(4)).join('x');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function isAllowedOrientation(item: Item, l: number, w: number, h: number, ctx: PackContext): boolean {
  return orientationsFor(item, ctx).some(
    (d) => Math.abs(d[0] - l) < 1e-6 && Math.abs(d[1] - w) < 1e-6 && Math.abs(d[2] - h) < 1e-6,
  );
}

export const orientationRule: PackRule = {
  id: 'orientation',
  label: 'This side up / rotations',
  description: 'Items only rotate the ways their master data allows; this-side-up items never tip over.',
  hard: true,
  check: (c, _s, ctx) =>
    isAllowedOrientation(c.unit.item, c.l, c.w, c.h, ctx)
      ? OK
      : { ok: false, reason: 'Orientation not allowed for this item' },
};
