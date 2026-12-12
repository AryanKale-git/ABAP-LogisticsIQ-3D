import { getSupport } from '../geometry';
import { OK, type PackRule } from '../types';

/** A stack is reported when the top item is this many times heavier, and at least this much heavier. */
const HEAVY_RATIO = 2;
const HEAVY_MIN_DIFF_KG = 15;

/** Soft rule: penalise a heavier item resting on a lighter one. */
export const heavyBottomRule: PackRule = {
  id: 'heavyBottom',
  label: 'Heavy at the bottom',
  description: 'Soft penalty when a heavy item sits on a lighter one.',
  hard: false,
  check: (c, s, ctx) => {
    let penalty = 0;
    const w = c.unit.item.weightKg;
    for (const { idx, share } of getSupport(c, s).supporters) {
      const below = s.placed[idx]!.unit.item.weightKg;
      if (w > below) penalty += share * Math.min(3, (w - below) / Math.max(below, 1));
    }
    return penalty > 0 ? { ok: true, penalty: penalty * ctx.params.heavyBottomWeight } : OK;
  },
  finalize: (s) => {
    let n = 0;
    for (const p of s.placed)
      for (const sup of p.supporters) {
        const top = p.unit.item.weightKg;
        const below = s.placed[sup.idx]!.unit.item.weightKg;
        if (top > below * HEAVY_RATIO && top - below > HEAVY_MIN_DIFF_KG) n++;
      }
    return n > 0
      ? [`${n} heavy-over-light stack${n === 1 ? '' : 's'} (item over twice the weight of the one below)`]
      : [];
  },
};
