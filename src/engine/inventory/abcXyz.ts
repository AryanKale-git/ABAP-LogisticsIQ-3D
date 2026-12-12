/**
 * ABC/XYZ classification.
 *  ABC: share of consumption value (units × unit value). A = top 80 % of value, B = next 15 %, C = rest.
 *  XYZ: coefficient of variation of weekly demand. X ≤ 0.12 (steady), Y ≤ 0.4, Z above (erratic).
 * Weekly buckets remove the day-of-week pattern, so XYZ measures real unpredictability.
 * Weekly CVs run lower than daily ones, so the cut-offs sit below the usual daily 0.5 / 1.0. Configurable.
 */

export type Abc = 'A' | 'B' | 'C';
export type Xyz = 'X' | 'Y' | 'Z';

export interface AbcXyzThresholds {
  a: number;
  b: number;
  x: number;
  y: number;
}

export const DEFAULT_THRESHOLDS: AbcXyzThresholds = { a: 0.8, b: 0.95, x: 0.12, y: 0.4 };

export interface AbcXyzInput {
  itemId: string;
  daily: number[];
  unitValue: number;
}

export interface AbcXyzRow {
  itemId: string;
  consumptionValue: number;
  /** Cumulative share of total value up to and including this SKU (sorted by value). */
  cumShare: number;
  cv: number;
  abc: Abc;
  xyz: Xyz;
}

export function weekly(daily: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i + 7 <= daily.length; i += 7) out.push(daily.slice(i, i + 7).reduce((a, b) => a + b, 0));
  return out;
}

export function coefficientOfVariation(xs: number[]): number {
  if (!xs.length) return 0;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  if (mean === 0) return Infinity;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  return sd / mean;
}

export function classifyAbcXyz(rows: AbcXyzInput[], t: AbcXyzThresholds = DEFAULT_THRESHOLDS): AbcXyzRow[] {
  const valued = rows
    .map((r) => ({ ...r, consumptionValue: r.daily.reduce((a, b) => a + b, 0) * r.unitValue }))
    .sort((a, b) => b.consumptionValue - a.consumptionValue || a.itemId.localeCompare(b.itemId));
  const total = valued.reduce((a, r) => a + r.consumptionValue, 0) || 1;
  let cum = 0;
  return valued.map((r) => {
    // Classify by the share *before* this SKU so the SKU that crosses 80 % is still an A.
    const before = cum / total;
    cum += r.consumptionValue;
    const cv = coefficientOfVariation(weekly(r.daily));
    return {
      itemId: r.itemId,
      consumptionValue: r.consumptionValue,
      cumShare: cum / total,
      cv,
      abc: before < t.a ? 'A' : before < t.b ? 'B' : 'C',
      xyz: cv <= t.x ? 'X' : cv <= t.y ? 'Y' : 'Z',
    };
  });
}

export const ABC_XYZ_ADVICE: Record<`${Abc}${Xyz}`, string> = {
  AX: 'High value, steady: tight continuous replenishment.',
  AY: 'High value, variable: forecast closely, moderate buffer.',
  AZ: 'High value, erratic: make to order or hold a planned buffer.',
  BX: 'Mid value, steady: automatic reorder point.',
  BY: 'Mid value, variable: periodic review.',
  BZ: 'Mid value, erratic: review case by case.',
  CX: 'Low value, steady: large lots, few orders.',
  CY: 'Low value, variable: simple min/max.',
  CZ: 'Low value, erratic: order on demand or delist.',
};
