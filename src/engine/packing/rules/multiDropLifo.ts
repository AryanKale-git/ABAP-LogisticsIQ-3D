import { OK, type PackRule } from '../types';

/**
 * Multi-drop LIFO: an item for a later stop must never sit between an earlier-stop item and the
 * doors (doors are at x = inner length). Conservative: any later-stop box fully rearward blocks.
 */
export const multiDropLifoRule: PackRule = {
  id: 'multiDropLifo',
  label: 'Multi-drop LIFO',
  description:
    'Later stops are loaded deeper; stop 1 sits nearest the doors, so no re-handling at each drop.',
  hard: true,
  check: (c, s) => {
    const stop = c.unit.dropStop;
    const end = c.x + c.l;
    for (const [st, maxX] of s.maxXByStop) {
      if (st > stop && maxX >= end - 1e-6)
        return { ok: false, reason: `Would be blocked by stop ${st} cargo` };
    }
    for (const [st, minEnd] of s.minXEndByStop) {
      if (st < stop && c.x >= minEnd - 1e-6) return { ok: false, reason: `Would block stop ${st} cargo` };
    }
    return OK;
  },
};
