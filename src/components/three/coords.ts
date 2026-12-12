/**
 * The single place where packing coordinates become three.js world coordinates.
 *
 * Packing: x along the cargo space (0 = front wall, toward the rear doors), y across, z up.
 * World:   X along the vehicle (cab at negative X, rear doors at +X), Y up, Z across (centred).
 * The cargo-space front wall sits at world X = 0 and the cargo floor at world Y = deckY.
 */
import type { Vehicle } from '@/types/domain';

export interface BoxLike {
  x: number;
  y: number;
  z: number;
  l: number;
  w: number;
  h: number;
}

/** Semitrailers have the kingpin behind the front wall; rigid trucks have the front axle ahead of it. */
export const isSemitrailer = (v: Vehicle) => (v.kingpinPosM ?? -1) >= 0;

export function deckHeight(v: Vehicle): number {
  if (v.kind === 'VAN') return 0.55;
  if (isSemitrailer(v)) return 1.25;
  return 1.1;
}

/** World-space centre of a packed box. */
export function boxCentre(b: BoxLike, v: Vehicle, deckY = deckHeight(v)): [number, number, number] {
  return [b.x + b.l / 2, deckY + b.z + b.h / 2, b.y + b.w / 2 - v.innerWidthM / 2];
}

/** World-space point for a packing-space point. */
export function toWorld(
  x: number,
  y: number,
  z: number,
  v: Vehicle,
  deckY = deckHeight(v),
): [number, number, number] {
  return [x, deckY + z, y - v.innerWidthM / 2];
}

/** Centre of the cargo space, used as the camera target. */
export function cargoCentre(v: Vehicle): [number, number, number] {
  return [v.innerLengthM / 2, deckHeight(v) + v.innerHeightM / 2, 0];
}

/** Rough overall length for camera framing (m). */
export function vehicleSpan(v: Vehicle): number {
  return v.innerLengthM + (isSemitrailer(v) ? 3.5 : 2.4);
}
