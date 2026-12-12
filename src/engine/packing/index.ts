/** Public API of the packing engine. */
import type { Item, OrderLine, Vehicle } from '@/types/domain';
import { buildContext, expandLines } from './context';
import {
  baselineFleet,
  cheapestMix,
  packFleet,
  savingsVsBaseline,
  type FleetResult,
  type Savings,
} from './multiVehicle';
import type { HazmatMatrixDef, PackOptions, PackParams } from './types';

export interface PlanRequest {
  lines: OrderLine[];
  items: Item[];
  vehicle: Vehicle;
  enabledRules: string[];
  hazmat: HazmatMatrixDef;
  params?: Partial<PackParams>;
  options?: PackOptions;
  /** When set, also rank these vehicle types by total cost. */
  mixCandidates?: Vehicle[];
}

export interface PlanResponse {
  optimized: FleetResult;
  baseline: FleetResult;
  savings: Savings;
  mixOptions?: FleetResult[];
  runtimeMs: number;
}

export function planLoad(req: PlanRequest): PlanResponse {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const ctx = buildContext(req.enabledRules, req.hazmat, req.params);
  const units = expandLines(req.lines, req.items);
  const optimized = packFleet(units, req.vehicle, ctx, req.options);
  const baseline = baselineFleet(units, req.vehicle, ctx);
  const res: PlanResponse = {
    optimized,
    baseline,
    savings: savingsVsBaseline(baseline, optimized),
    runtimeMs: 0,
  };
  if (req.mixCandidates?.length)
    res.mixOptions = cheapestMix(units, req.mixCandidates, ctx, { seed: req.options?.seed });
  res.runtimeMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
  return res;
}

export { buildContext, expandLines, DEFAULT_PARAMS } from './context';
export { baselinePack, auditState } from './baseline';
export { improve, objective } from './improve';
export { packSingle } from './packer';
export { baselineFleet, cheapestMix, packFleet, savingsVsBaseline } from './multiVehicle';
export type { FleetResult, Savings } from './multiVehicle';
export { RULE_META, RULE_IDS, LOCKED_RULES } from './rules';
export { describePosition } from './sequence';
export type * from './types';
