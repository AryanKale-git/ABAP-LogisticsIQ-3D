import { createRng } from '@/lib/rng';

/**
 * Bullwhip effect: a four-tier ordering game (retailer, wholesaler, distributor, factory).
 * Each tier sees only the orders of the tier below it (unless information is shared), forecasts by
 * exponential smoothing, and orders enough to cover that forecast plus a share of the gap between
 * its target stock position and its actual one. Lead time delays every shipment. Small wobbles in
 * customer demand grow into big swings further up the chain.
 */
export const TIERS = ['Retailer', 'Wholesaler', 'Distributor', 'Factory'] as const;

export interface BullwhipParams {
  /** Weeks between placing an order and receiving it (1–6). */
  leadTimeWeeks: number;
  /** How hard a tier corrects a stock gap each week (0.1 calm … 1 panicky). */
  overreaction: number;
  /** Every tier forecasts from real customer demand instead of the orders it receives. */
  shareInfo: boolean;
  weeks?: number;
  seed?: number;
}

export interface BullwhipResult {
  demand: number[];
  /** orders[tier][week] placed by each tier. */
  orders: number[][];
  /** Variance of each tier's orders divided by the variance of customer demand. */
  varianceRatio: number[];
}

export function variance(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
}

/** Customer demand: steady around 100 units a week with small noise and one lasting step up. */
export function customerDemand(weeks: number, seed = 7): number[] {
  const rng = createRng(seed);
  return Array.from({ length: weeks }, (_, w) => Math.max(0, Math.round((w >= 8 ? 110 : 100) + rng.normal(0, 4))));
}

export function simulateBullwhip(p: BullwhipParams): BullwhipResult {
  const weeks = p.weeks ?? 52;
  const L = Math.max(1, Math.round(p.leadTimeWeeks));
  const alpha = 0.4; // forecast smoothing
  const a = Math.min(1, Math.max(0.05, p.overreaction));
  const demand = customerDemand(weeks, p.seed);
  const n = TIERS.length;
  const orders: number[][] = TIERS.map(() => []);
  const forecast = Array<number>(n).fill(100);
  // Inventory position = stock on hand + on order - backlog; starts at the target.
  const position = Array<number>(n).fill(100 * (L + 1));

  for (let w = 0; w < weeks; w++) {
    let incoming = demand[w]!;
    for (let t = 0; t < n; t++) {
      const signal = p.shareInfo ? demand[w]! : incoming;
      forecast[t] = alpha * signal + (1 - alpha) * forecast[t]!;
      position[t] = position[t]! - incoming;
      const target = forecast[t]! * (L + 1);
      const order = Math.max(0, forecast[t]! + a * (target - position[t]! - forecast[t]!));
      position[t] = position[t]! + order;
      orders[t]!.push(order);
      incoming = order;
    }
  }
  const vd = variance(demand) || 1;
  return { demand, orders, varianceRatio: orders.map((o) => variance(o) / vd) };
}
