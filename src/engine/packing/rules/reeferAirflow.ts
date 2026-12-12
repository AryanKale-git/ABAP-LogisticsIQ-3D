import { OK, type PackRule } from '../types';

/**
 * Reefer airflow: keep the top clearance under the roof (the red "max load line"), the front
 * air-return gap and the rear-door gap free. Floor channels are assumed kept clear by loading on
 * pallets or slotted floors, which the 3D view shows.
 */
export const reeferAirflowRule: PackRule = {
  id: 'reeferAirflow',
  label: 'Reefer airflow',
  description: 'Keeps the max load line, front air-return gap and rear-door gap clear in reefers.',
  hard: true,
  check: (c, s) => {
    const r = s.vehicle.reefer;
    if (!r) return OK;
    const v = s.vehicle;
    if (c.z + c.h > v.innerHeightM - r.topClearanceM + 1e-6)
      return { ok: false, reason: 'Above the reefer max load line' };
    if (c.x < r.frontAirGapM - 1e-6) return { ok: false, reason: 'Blocks the front air-return gap' };
    if (c.x + c.l > v.innerLengthM - r.rearDoorGapM + 1e-6)
      return { ok: false, reason: 'Blocks the rear-door air gap' };
    return OK;
  },
};

/** Usable height in a reefer (m). */
export const maxLoadLineM = (innerHeightM: number, topClearanceM: number) => innerHeightM - topClearanceM;
