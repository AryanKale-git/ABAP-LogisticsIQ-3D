import { getSupport } from '../geometry';
import { OK, type Candidate, type PackRule, type PackState } from '../types';

/** Weight an item can carry: 0 when it is not stackable. */
export const crushCapacity = (stackable: boolean, maxLoadOnTopKg: number) => (stackable ? maxLoadOnTopKg : 0);

/**
 * Extra load each placed box would carry if the candidate were placed. The candidate's weight is
 * split over the boxes directly beneath it by overlap area, and each of those passes its share down
 * to its own supporters in the same proportions.
 */
export function loadTransfer(c: Candidate, s: PackState): Map<number, number> {
  const added = new Map<number, number>();
  const push = (idx: number, kg: number) => {
    added.set(idx, (added.get(idx) ?? 0) + kg);
    for (const sub of s.placed[idx]!.supporters) push(sub.idx, kg * sub.share);
  };
  for (const { idx, share } of getSupport(c, s).supporters) push(idx, c.unit.item.weightKg * share);
  return added;
}

export const crushLimitRule: PackRule = {
  id: 'crushLimit',
  label: 'Crush limit',
  description:
    'The weight stacked above an item never exceeds its max load on top (non-stackable items carry nothing).',
  hard: true,
  check: (c, s) => {
    for (const [idx, kg] of loadTransfer(c, s)) {
      const p = s.placed[idx]!;
      const cap = crushCapacity(p.unit.item.stackable, p.unit.item.maxLoadOnTopKg);
      if (p.loadOnTopKg + kg > cap + 1e-6)
        return {
          ok: false,
          reason: `${p.unit.item.sku} would carry ${Math.round(p.loadOnTopKg + kg)} kg (limit ${cap} kg)`,
        };
    }
    return OK;
  },
};
