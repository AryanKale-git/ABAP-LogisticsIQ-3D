/**
 * Safety stock and reorder point with demand uncertainty only (fixed lead time):
 *
 *   SS  = z × σ_d × √L
 *   ROP = Σ forecast over the lead time + SS
 *
 * σ_d is the std-dev of the one-step forecast error, so a good forecast needs less buffer.
 */

/** Inverse standard normal CDF (Acklam's rational approximation, |error| < 1.2e-9). */
export function normInv(p: number): number {
  if (p <= 0 || p >= 1) throw new RangeError('p must be in (0, 1)');
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) /
      ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  }
  if (p > 1 - lo) return -normInv(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) /
    (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1);
}

export function safetyStock(serviceLevel: number, sigmaPerDay: number, leadTimeDays: number): number {
  return Math.max(0, normInv(serviceLevel) * sigmaPerDay * Math.sqrt(leadTimeDays));
}

export function reorderPoint(forecast: number[], leadTimeDays: number, ss: number): number {
  let demand = 0;
  for (let i = 0; i < leadTimeDays; i++) demand += forecast[i] ?? forecast[forecast.length - 1] ?? 0;
  return demand + ss;
}

/** Days until on-hand stock falls to the reorder point at the forecast rate (0 = already there). */
export function daysToReorder(onHand: number, rop: number, forecast: number[]): number | null {
  if (onHand <= rop) return 0;
  let stock = onHand;
  for (let d = 0; d < forecast.length; d++) {
    stock -= forecast[d]!;
    if (stock <= rop) return d + 1;
  }
  return null; // beyond the forecast horizon
}

export type ReorderStatus = 'REORDER_NOW' | 'REORDER_SOON' | 'OK';

export function reorderStatus(days: number | null, soonDays = 7): ReorderStatus {
  if (days === 0) return 'REORDER_NOW';
  if (days !== null && days <= soonDays) return 'REORDER_SOON';
  return 'OK';
}
