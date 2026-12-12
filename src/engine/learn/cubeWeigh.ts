/**
 * "Cube out vs weigh out": a truck is full either when its space runs out (cube-out, light goods
 * such as crisps) or when its weight limit is reached first (weigh-out, dense goods such as cement).
 */
export interface CubeWeighResult {
  /** Usable volume after a packing allowance (m³). */
  usableVolM3: number;
  /** Load the truck can take, limited by space or by weight (kg). */
  loadKg: number;
  /** Volume that load occupies (m³). */
  loadVolM3: number;
  volumeFillPct: number;
  weightFillPct: number;
  limit: 'CUBE' | 'WEIGHT';
  /** Density at which space and weight run out together (kg/m³). */
  breakEvenKgM3: number;
}

/** Share of the inner volume usable in practice (gaps between cartons, door clearance). */
export const PACKING_ALLOWANCE = 0.85;

export function cubeOrWeigh(volumeM3: number, maxPayloadKg: number, densityKgM3: number): CubeWeighResult {
  const usableVolM3 = volumeM3 * PACKING_ALLOWANCE;
  const breakEvenKgM3 = maxPayloadKg / usableVolM3;
  const d = Math.max(1e-6, densityKgM3);
  const limit = d > breakEvenKgM3 ? 'WEIGHT' : 'CUBE';
  const loadKg = limit === 'WEIGHT' ? maxPayloadKg : usableVolM3 * d;
  const loadVolM3 = loadKg / d;
  return {
    usableVolM3,
    loadKg,
    loadVolM3,
    volumeFillPct: (100 * loadVolM3) / volumeM3,
    weightFillPct: (100 * loadKg) / maxPayloadKg,
    limit,
    breakEvenKgM3,
  };
}
