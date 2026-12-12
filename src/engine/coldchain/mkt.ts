/**
 * Mean kinetic temperature (Haynes formula, as used in USP <1079.2>):
 *
 *   MKT = (ΔH / R) / ( −ln( Σ exp(−ΔH / (R·Tᵢ)) / n ) )      with Tᵢ in kelvin
 *
 * ΔH defaults to 83.144 kJ/mol, so ΔH / R = 10 000 K. Readings should be equally spaced.
 * MKT weights warm periods more than an arithmetic mean does, because degradation rates
 * grow exponentially with temperature.
 */
const KELVIN = 273.15;
const R = 8.3144598; // J/(mol·K)

export function meanKineticTemperature(tempsC: number[], deltaHkJ = 83.144): number {
  if (!tempsC.length) return NaN;
  const hr = (deltaHkJ * 1000) / R;
  const sum = tempsC.reduce((s, c) => s + Math.exp(-hr / (c + KELVIN)), 0);
  return hr / -Math.log(sum / tempsC.length) - KELVIN;
}

export const arithmeticMean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
