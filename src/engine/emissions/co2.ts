/**
 * Trip CO₂ estimate (kg). The vehicle factor is for an average load; an empty truck burns less and
 * a full one more. Linear load adjustment from 85% (empty) to 115% (full) of the factor.
 * Illustrative seed model, not a GLEC-certified calculation.
 */
export function tripCo2Kg(distanceKm: number, co2KgPerKm: number, weightFillFraction: number): number {
  const f = Math.min(1, Math.max(0, weightFillFraction));
  return distanceKm * co2KgPerKm * (0.85 + 0.3 * f);
}

export function tripCostInr(distanceKm: number, costPerKmInr: number, fixedTripCostInr: number): number {
  return fixedTripCostInr + distanceKm * costPerKmInr;
}
