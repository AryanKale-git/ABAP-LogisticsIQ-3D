import type { Item } from '@/types/domain';
import { horizontalGap } from '../geometry';
import { OK, type HazmatMatrixDef, type PackRule } from '../types';

const isFood = (i: Item) =>
  i.freightType === 'COLD_CHAIN_FOOD' || i.tempClass === 'CHILLED_FOOD' || i.tempClass === 'FROZEN_FOOD';

function matches(pattern: string, item: Item, other: Item): boolean {
  if (pattern === '*') return item !== other;
  if (pattern === '*FOOD') return isFood(item);
  return item.hazmatClass === pattern;
}

/**
 * Required separation between two items under the (simplified) matrix.
 * Returns undefined when unrestricted, null when they may not share a vehicle, or metres.
 */
export function requiredSeparation(a: Item, b: Item, m: HazmatMatrixDef): number | null | undefined {
  if (!a.hazmatClass && !b.hazmatClass) return undefined;
  let result: number | null | undefined;
  for (const r of m.rules) {
    const hit =
      (r.a === a.hazmatClass && matches(r.b, b, a)) || (r.a === b.hazmatClass && matches(r.b, a, b));
    if (!hit) continue;
    if (r.minSeparationM === null) return null;
    result = Math.max(result ?? 0, r.minSeparationM);
  }
  return result;
}

export const hazmatSegregationRule: PackRule = {
  id: 'hazmatSegregation',
  label: 'Hazmat segregation',
  description:
    'Simplified segregation matrix: e.g. flammables (3) apart from oxidisers (5.1); gas cylinders (2.x) upright.',
  hard: true,
  check: (c, s, ctx) => {
    const item = c.unit.item;
    if (
      item.hazmatClass &&
      ctx.hazmat.uprightClasses.includes(item.hazmatClass) &&
      Math.abs(c.h - item.heightM) > 1e-6
    )
      return { ok: false, reason: `UN ${item.hazmatClass} must travel upright` };
    // A plain item can only clash with placed hazmat items; a hazmat item is checked against everything.
    const others = item.hazmatClass ? s.placed : s.hazmatIdx.map((i) => s.placed[i]!);
    for (const p of others) {
      const need = requiredSeparation(item, p.unit.item, ctx.hazmat);
      if (need === undefined) continue;
      if (need === null)
        return {
          ok: false,
          reason: `UN ${item.hazmatClass ?? p.unit.item.hazmatClass} cannot share a vehicle with ${p.unit.item.sku}`,
        };
      if (horizontalGap(c, p) + 1e-6 < need)
        return { ok: false, reason: `Needs ${need} m from ${p.unit.item.sku}` };
    }
    return OK;
  },
};
