/**
 * Base merit of a candidate position (lower is better): toward the cab first (low x), then low z,
 * then low y. A weighted sum rather than a strict lexicographic order, so the packer builds stable
 * "walls" from the front: stacking up to the roof beats stepping 25 cm further back.
 * Soft rules add penalties on top of this score.
 */
import type { Box } from './types';

export const MERIT_WEIGHTS = { x: 10, z: 1, y: 0.1 } as const;

export function baseMerit(b: Box): number {
  return b.x * MERIT_WEIGHTS.x + b.z * MERIT_WEIGHTS.z + b.y * MERIT_WEIGHTS.y;
}
