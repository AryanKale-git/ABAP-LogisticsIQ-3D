import { OK, type PackRule } from '../types';

/** Soft rule: CRITICAL items as close to the rear doors as possible for the fastest hand-over. */
export const criticalNearDoorRule: PackRule = {
  id: 'criticalNearDoor',
  label: 'Critical near the doors',
  description: 'CRITICAL priority items are placed nearest the rear doors for fastest unloading.',
  hard: false,
  check: (c, s, ctx) => {
    if (c.unit.item.priority !== 'CRITICAL') return OK;
    const dist = Math.max(0, s.vehicle.innerLengthM - (c.x + c.l));
    return { ok: true, penalty: dist * ctx.params.criticalDoorWeight + c.z * 0.5 };
  },
  finalize: (s, ctx) => {
    const far = s.placed.filter(
      (p) =>
        p.unit.item.priority === 'CRITICAL' &&
        s.vehicle.innerLengthM - (p.x + p.l) > ctx.params.criticalMaxDoorDistanceM,
    );
    return far.length
      ? [
          `${far.length} critical item${far.length === 1 ? ' is' : 's are'} more than ${ctx.params.criticalMaxDoorDistanceM} m from the doors`,
        ]
      : [];
  },
};
