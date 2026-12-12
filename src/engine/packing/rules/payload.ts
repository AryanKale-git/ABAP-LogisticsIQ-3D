import { OK, type PackRule } from '../types';

export const payloadRule: PackRule = {
  id: 'payload',
  label: 'Max payload',
  description: 'Total cargo weight stays within the vehicle payload.',
  hard: true,
  check: (c, s) =>
    s.totalWeightKg + c.unit.item.weightKg <= s.vehicle.maxPayloadKg + 1e-6
      ? OK
      : { ok: false, reason: 'Payload limit reached' },
};
