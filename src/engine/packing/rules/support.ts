import { getSupport } from '../geometry';
import { OK, type PackRule } from '../types';

/** At least X% (default 75%) of the base must rest on the floor or on boxes below. */
export const supportRule: PackRule = {
  id: 'support',
  label: 'Base support',
  description: 'At least 75% of each base area must be supported.',
  hard: true,
  check: (c, s, ctx) => {
    const sup = getSupport(c, s);
    if (sup.onFloor) return OK;
    return sup.supportedFraction + 1e-9 >= ctx.params.minSupportFraction
      ? OK
      : { ok: false, reason: `Only ${Math.round(sup.supportedFraction * 100)}% of the base is supported` };
  },
};
