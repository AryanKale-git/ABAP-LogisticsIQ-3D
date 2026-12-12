import { EPS, insideContainer } from '../geometry';
import { OK, type PackRule } from '../types';

/** Inside the vehicle walls and, for multi-temp vehicles, entirely inside one compartment. */
export const boundsRule: PackRule = {
  id: 'bounds',
  label: 'Inside vehicle / compartment',
  description: 'Every box stays inside the cargo space and inside a single temperature compartment.',
  hard: true,
  locked: true,
  check: (c, s) => {
    const v = s.vehicle;
    if (!insideContainer(c, v.innerLengthM, v.innerWidthM, v.innerHeightM))
      return { ok: false, reason: 'Outside the cargo space' };
    if (v.compartments?.length) {
      const comp = v.compartments.find((k) => c.x >= k.fromM - EPS && c.x + c.l <= k.toM + EPS);
      if (!comp) return { ok: false, reason: 'Crosses a bulkhead between compartments' };
      c.compartment = comp;
    }
    return OK;
  },
};
