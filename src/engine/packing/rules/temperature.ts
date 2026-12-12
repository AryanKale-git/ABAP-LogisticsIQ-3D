import type { Compartment, Item, TempClassId } from '@/types/domain';
import { OK, type PackRule } from '../types';

/** Classes that may share one space without a bulkhead (illustrative). */
const COMPATIBLE: Record<TempClassId, TempClassId[]> = {
  AMBIENT: ['AMBIENT', 'CRT'],
  CRT: ['CRT', 'AMBIENT'],
  COOL: ['COOL'],
  REFRIGERATED: ['REFRIGERATED'],
  CHILLED_FOOD: ['CHILLED_FOOD'],
  FROZEN_PHARMA: ['FROZEN_PHARMA'],
  FROZEN_FOOD: ['FROZEN_FOOD'],
  ULTRA_LOW: ['ULTRA_LOW'],
  CRYOGENIC: ['CRYOGENIC'],
};

/** Classes that need active temperature control unless the item is in a passive shipper. */
const NEEDS_REEFER = new Set<TempClassId>([
  'COOL',
  'REFRIGERATED',
  'CHILLED_FOOD',
  'FROZEN_PHARMA',
  'FROZEN_FOOD',
]);

export const tempCompatible = (a: TempClassId, b: TempClassId) => COMPATIBLE[a].includes(b);

/**
 * Passive validated shippers (vaccine shippers, organ boxes, dry-ice and LN2 shippers) hold their
 * own temperature, so they may ride in any space. Ultra-low and cryogenic always travel this way.
 */
export const isPassiveShipper = (item: Item) =>
  item.packaging === 'VACCINE_SHIPPER' ||
  item.packaging === 'ORGAN_BOX' ||
  item.tempClass === 'ULTRA_LOW' ||
  item.tempClass === 'CRYOGENIC';

export function compatibleCompartments(item: Item, comps: Compartment[]): Compartment[] {
  if (isPassiveShipper(item)) return comps;
  return comps.filter((c) => tempCompatible(item.tempClass, c.tempClass));
}

export const temperatureRule: PackRule = {
  id: 'temperature',
  label: 'Temperature class',
  description:
    'Items only go into a compartment of a compatible temperature class; incompatible classes never share a space without a bulkhead.',
  hard: true,
  check: (c, s) => {
    const item = c.unit.item;
    if (isPassiveShipper(item)) return OK;
    const v = s.vehicle;
    if (v.compartments?.length) {
      const comp =
        c.compartment ?? v.compartments.find((k) => c.x >= k.fromM - 1e-6 && c.x + c.l <= k.toM + 1e-6);
      if (!comp) return { ok: false, reason: 'Not inside a temperature compartment' };
      return tempCompatible(item.tempClass, comp.tempClass)
        ? OK
        : { ok: false, reason: `${item.tempClass} cannot go in a ${comp.tempClass} compartment` };
    }
    if (NEEDS_REEFER.has(item.tempClass) && !v.reefer)
      return { ok: false, reason: `${item.tempClass} needs a reefer vehicle` };
    for (const [cls, n] of s.activeClasses) {
      if (n > 0 && !tempCompatible(item.tempClass, cls))
        return { ok: false, reason: `${item.tempClass} cannot share a space with ${cls} without a bulkhead` };
    }
    return OK;
  },
};
