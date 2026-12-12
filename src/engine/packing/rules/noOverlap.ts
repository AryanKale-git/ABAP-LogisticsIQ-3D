import { collides } from '../geometry';
import { OK, type PackRule } from '../types';

export const noOverlapRule: PackRule = {
  id: 'noOverlap',
  label: 'No overlap',
  description: 'Two boxes can never occupy the same space.',
  hard: true,
  locked: true,
  check: (c, s) => (collides(c, s) ? { ok: false, reason: 'Overlaps another box' } : OK),
};
