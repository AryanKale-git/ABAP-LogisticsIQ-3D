/**
 * Improvement phase: randomized restarts over the item order. Starts with each deterministic sort
 * strategy, then perturbs the best order found (swaps inside the same compartment / stop /
 * priority group, so the business ordering is never broken) until the time budget or iteration
 * cap runs out. Keeps the plan with the best objective.
 */
import { createRng } from '@/lib/rng';
import type { Vehicle } from '@/types/domain';
import { packSingle, type PackSingleOutput } from './packer';
import { groupKey, sortUnits, type SortStrategyId } from './sortStrategies';
import type { PackContext, PackOptions, PackUnit } from './types';

const STRATEGIES: SortStrategyId[] = ['default', 'volumeDesc', 'baseAreaDesc', 'heightDesc', 'weightDesc'];

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Objective (higher is better): loaded volume and value, minus warnings and soft penalties. */
export function objective(r: PackSingleOutput, units: PackUnit[]): number {
  const v = r.state.vehicle;
  const cap = v.innerLengthM * v.innerWidthM * v.innerHeightM;
  const vol = r.state.placed.reduce((t, p) => t + p.l * p.w * p.h, 0);
  const totalValue = units.reduce((t, u) => t + u.item.valueInr, 0) || 1;
  const value = r.state.placed.reduce((t, p) => t + p.unit.item.valueInr, 0);
  const placedFrac = units.length ? r.state.placed.length / units.length : 1;
  const realWarnings = r.plan.warnings.filter((w) => !w.includes('could not be loaded')).length;
  return (
    (vol / cap) * 100 + (value / totalValue) * 20 + placedFrac * 40 - realWarnings * 5 - r.penaltySum * 0.01
  );
}

export function improve(
  units: PackUnit[],
  vehicle: Vehicle,
  ctx: PackContext,
  opts: PackOptions = {},
): PackSingleOutput & { iterations: number } {
  const budget = opts.timeBudgetMs ?? 1500;
  const maxIter = opts.maxIterations ?? Infinity;
  const rng = createRng(opts.seed ?? 1);
  const start = now();
  let iterations = 0;

  let best: PackSingleOutput | null = null;
  let bestScore = -Infinity;
  let bestOrder: PackUnit[] = [];

  const consider = (order: PackUnit[]) => {
    iterations++;
    const r = packSingle(order, vehicle, ctx);
    const score = objective(r, units);
    if (score > bestScore + 1e-9) {
      best = r;
      bestScore = score;
      bestOrder = order;
    }
    return r;
  };
  const perfect = (r: PackSingleOutput) => r.leftover.length === 0 && r.plan.warnings.length === 0;
  const outOfTime = () => iterations >= maxIter || now() - start > budget;

  for (const strat of STRATEGIES) {
    const r = consider(sortUnits(units, vehicle, ctx, strat));
    // Everything fits cleanly with the default order: nothing to improve on fill.
    if (strat === 'default' && perfect(r)) return { ...r, iterations };
    if (outOfTime()) break;
  }

  const groups = bestOrder.map((u) => groupKey(u, vehicle, ctx));
  while (!outOfTime() && bestOrder.length > 1) {
    const order = bestOrder.slice();
    const g = groups.slice();
    const moves = 1 + rng.int(0, 3);
    for (let m = 0; m < moves; m++) {
      const i = rng.int(0, order.length - 1);
      // Find a partner in the same group, nearby, so perturbations stay local.
      const j = Math.min(order.length - 1, Math.max(0, i + rng.int(-12, 12)));
      if (i !== j && g[i] === g[j]) {
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
    }
    const before = bestScore;
    consider(order);
    if (bestScore > before)
      for (let k = 0; k < order.length; k++) groups[k] = groupKey(bestOrder[k]!, vehicle, ctx);
    if (best && perfect(best)) break;
  }

  return { ...(best as unknown as PackSingleOutput), iterations };
}
