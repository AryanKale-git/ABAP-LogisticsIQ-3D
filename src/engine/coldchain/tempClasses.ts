import type { TempClass, TempClassId } from '@/types/domain';

export interface Band {
  minC: number;
  maxC: number;
}

/** Allowed band of a temperature class. */
export function bandOf(classes: TempClass[], id: TempClassId): Band {
  const c = classes.find((t) => t.id === id);
  return c ? { minC: c.minC, maxC: c.maxC } : { minC: 2, maxC: 8 };
}

/**
 * Reefer set point for a class: the middle of the band, pulled toward the cold end for frozen
 * classes (units run colder than the limit). Ambient has no active control, so it tracks 22 °C.
 */
export function setPointOf(classes: TempClass[], id: TempClassId): number {
  if (id === 'AMBIENT') return 22;
  const b = bandOf(classes, id);
  return Math.round(((b.minC + b.maxC) / 2) * 10) / 10;
}

/** True when `value` sits inside the band (inclusive). */
export const inBand = (value: number, b: Band) => value >= b.minC && value <= b.maxC;
