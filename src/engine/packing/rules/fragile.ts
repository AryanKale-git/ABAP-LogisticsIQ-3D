import { getSupport } from '../geometry';
import { OK, type PackRule } from '../types';

/** Nothing may rest on top of a fragile item. */
export const fragileRule: PackRule = {
  id: 'fragile',
  label: 'Fragile on top',
  description: 'Nothing is ever stacked on a fragile item.',
  hard: true,
  check: (c, s) => {
    for (const { idx } of getSupport(c, s).supporters) {
      if (s.placed[idx]!.unit.item.fragile) return { ok: false, reason: 'Would rest on a fragile item' };
    }
    return OK;
  },
};
