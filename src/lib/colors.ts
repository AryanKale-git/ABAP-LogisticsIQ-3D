import type { FreightType } from '@/types/domain';
/** Colour helpers. SKU colours come from seed data; anything without one gets a stable palette colour. */

const PALETTE = [
  '#5eead4',
  '#93c5fd',
  '#c4b5fd',
  '#f9a8d4',
  '#fcd34d',
  '#a5b4fc',
  '#86efac',
  '#fdba74',
  '#67e8f9',
  '#d8b4fe',
] as const;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function skuColor(id: string, colorHex?: string): string {
  return colorHex ?? PALETTE[hash(id) % PALETTE.length]!;
}

/** Black or white text for a given background, by relative luminance. */
export function readableOn(hex: string): '#0b0f14' | '#ffffff' {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#ffffff';
  const n = parseInt(m[1]!, 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.4 ? '#0b0f14' : '#ffffff';
}

/** Categorical colours: no orange (cab), no red/amber (warnings); green only for corridor freight. */
export const FREIGHT_COLOR: Record<FreightType, string> = {
  GENERAL: '#2cc3b5',
  ECOMMERCE_MULTIDROP: '#60a5fa',
  PHARMA: '#a78bfa',
  CRITICAL_MEDICAL: '#4ade80',
  COLD_CHAIN_FOOD: '#38bdf8',
  FRAGILE_HIGH_VALUE: '#f472b6',
  HAZMAT: '#94a3b8',
};
