/**
 * Multi-vehicle mode: keep opening vehicles until everything is loaded, and compare vehicle mixes
 * (e.g. 1 × 32 ft vs 2 × 19 ft) with the cost model.
 */
import { tripCo2Kg, tripCostInr } from '@/engine/emissions/co2';
import type { LoadPlan, Vehicle } from '@/types/domain';
import { baselinePack } from './baseline';
import { improve } from './improve';
import type { PackContext, PackOptions, PackUnit } from './types';

const MAX_VEHICLES = 20;

export interface FleetResult {
  plans: LoadPlan[];
  vehicles: Vehicle[];
  unplaced: LoadPlan['unplaced'];
  totalCostInr: number;
  totalCo2Kg: number;
  /** Loaded volume ÷ total capacity of all vehicles used (%). */
  avgVolumeFillPct: number;
  avgWeightFillPct: number;
  loadedValueInr: number;
  loadedUnits: number;
  label: string;
}

export function summarizeFleet(
  plans: LoadPlan[],
  vehicles: Vehicle[],
  unplaced: LoadPlan['unplaced'],
  ctx: PackContext,
  valueOf: (itemId: string) => number,
): FleetResult {
  let cost = 0;
  let co2 = 0;
  let cap = 0;
  let vol = 0;
  let pay = 0;
  let wt = 0;
  let value = 0;
  let units = 0;
  plans.forEach((p, i) => {
    const v = vehicles[i]!;
    const capV = v.innerLengthM * v.innerWidthM * v.innerHeightM;
    cap += capV;
    vol += (p.kpis.volumeFillPct / 100) * capV;
    pay += v.maxPayloadKg;
    wt += (p.kpis.weightFillPct / 100) * v.maxPayloadKg;
    cost += tripCostInr(ctx.params.distanceKm, v.costPerKmInr, v.fixedTripCostInr);
    co2 += tripCo2Kg(ctx.params.distanceKm, v.co2KgPerKm, p.kpis.weightFillPct / 100);
    for (const pl of p.placements) value += valueOf(pl.itemId);
    units += p.placements.length;
  });
  const counts = new Map<string, number>();
  for (const v of vehicles) counts.set(v.name, (counts.get(v.name) ?? 0) + 1);
  return {
    plans,
    vehicles,
    unplaced,
    totalCostInr: Math.round(cost),
    totalCo2Kg: Math.round(co2 * 10) / 10,
    avgVolumeFillPct: cap ? Math.round((vol / cap) * 1000) / 10 : 0,
    avgWeightFillPct: pay ? Math.round((wt / pay) * 1000) / 10 : 0,
    loadedValueInr: Math.round(value),
    loadedUnits: units,
    label: [...counts.entries()].map(([n, c]) => `${c} × ${n}`).join(' + ') || 'No vehicle',
  };
}

type Packer = (units: PackUnit[], vehicle: Vehicle) => { plan: LoadPlan; leftover: PackUnit[] };

function fleetWith(
  units: PackUnit[],
  pickVehicle: (remaining: PackUnit[], n: number) => Vehicle,
  pack: Packer,
) {
  const plans: LoadPlan[] = [];
  const used: Vehicle[] = [];
  let remaining = units;
  while (remaining.length && plans.length < MAX_VEHICLES) {
    const v = pickVehicle(remaining, plans.length);
    const r = pack(remaining, v);
    if (r.plan.placements.length === 0) break;
    // Each vehicle's own plan lists only its own leftovers once we move on; keep the last vehicle's.
    plans.push({
      ...r.plan,
      unplaced: [],
      warnings: r.plan.warnings.filter((w) => !w.includes('could not be loaded')),
    });
    used.push(v);
    remaining = r.leftover;
  }
  const unplaced = remaining.map((u) => ({
    itemId: u.item.id,
    reason: 'Does not fit any vehicle of this type (size, temperature or rules)',
  }));
  return { plans, used, unplaced };
}

const valueMap = (units: PackUnit[]) => {
  const m = new Map<string, number>();
  for (const u of units) m.set(u.item.id, u.item.valueInr);
  return (id: string) => m.get(id) ?? 0;
};

/** Optimized plan for one vehicle type, opening more vehicles as needed. */
export function packFleet(
  units: PackUnit[],
  vehicle: Vehicle,
  ctx: PackContext,
  opts: PackOptions = {},
): FleetResult {
  const perVehicle: PackOptions = { ...opts, timeBudgetMs: opts.timeBudgetMs ?? 1500 };
  const { plans, used, unplaced } = fleetWith(
    units,
    () => vehicle,
    (u, v) => improve(u, v, ctx, perVehicle),
  );
  return summarizeFleet(plans, used, unplaced, ctx, valueMap(units));
}

/** Manual-style baseline for one vehicle type, opening more vehicles as needed. */
export function baselineFleet(units: PackUnit[], vehicle: Vehicle, ctx: PackContext): FleetResult {
  const { plans, used, unplaced } = fleetWith(
    units,
    () => vehicle,
    (u, v) => baselinePack(u, v, ctx),
  );
  return summarizeFleet(plans, used, unplaced, ctx, valueMap(units));
}

/**
 * Cheapest vehicle mix. Tries every candidate type on its own, plus "largest type for the bulk,
 * then the best-fitting type for the remainder". Options that leave anything unloaded are ranked
 * after complete ones. Returns all options, cheapest complete option first.
 */
export function cheapestMix(
  units: PackUnit[],
  candidates: Vehicle[],
  ctx: PackContext,
  opts: PackOptions = {},
): FleetResult[] {
  const quick: PackOptions = {
    maxIterations: opts.maxIterations ?? 4,
    timeBudgetMs: opts.timeBudgetMs ?? 250,
    seed: opts.seed,
  };
  const pack: Packer = (u, v) => improve(u, v, ctx, quick);
  const valueOf = valueMap(units);
  const options: FleetResult[] = [];

  for (const v of candidates) {
    const f = fleetWith(units, () => v, pack);
    if (f.plans.length) options.push(summarizeFleet(f.plans, f.used, f.unplaced, ctx, valueOf));
  }

  const byCap = candidates.slice().sort((a, b) => cap(b) - cap(a));
  const big = byCap[0];
  if (big && candidates.length > 1) {
    for (const small of byCap.slice(1)) {
      const f = fleetWith(
        units,
        (remaining) => (remainingVolume(remaining) > cap(small) * 0.9 ? big : small),
        pack,
      );
      if (f.plans.length && new Set(f.used.map((v) => v.id)).size > 1)
        options.push(summarizeFleet(f.plans, f.used, f.unplaced, ctx, valueOf));
    }
  }

  return options.sort((a, b) => a.unplaced.length - b.unplaced.length || a.totalCostInr - b.totalCostInr);
}

const cap = (v: Vehicle) => v.innerLengthM * v.innerWidthM * v.innerHeightM;
const remainingVolume = (units: PackUnit[]) =>
  units.reduce((t, u) => t + u.item.lengthM * u.item.widthM * u.item.heightM, 0);

export interface Savings {
  vehicles: number;
  costInr: number;
  co2Kg: number;
  fillPctPoints: number;
}

export function savingsVsBaseline(baseline: FleetResult, optimized: FleetResult): Savings {
  return {
    vehicles: baseline.vehicles.length - optimized.vehicles.length,
    costInr: baseline.totalCostInr - optimized.totalCostInr,
    co2Kg: Math.round((baseline.totalCo2Kg - optimized.totalCo2Kg) * 10) / 10,
    fillPctPoints: Math.round((optimized.avgVolumeFillPct - baseline.avgVolumeFillPct) * 10) / 10,
  };
}
