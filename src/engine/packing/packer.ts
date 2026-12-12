/**
 * Single-vehicle Extreme-Point packer (Crainic, Perboli & Tadei, 2008).
 *
 * For each unit (in the given order) every extreme point × allowed orientation is a candidate.
 * Candidates are sorted by base merit; each runs the hard-rule pipeline, feasible ones add soft
 * penalties, and the lowest total wins. Because penalties are never negative, scanning stops as
 * soon as a candidate's base merit is above the best total found so far.
 */
import type { LoadPlan, Placement, Vehicle } from '@/types/domain';
import { ExtremePointSet } from './extremePoints';
import { EPS, getSupport, gridInsert, projectDown } from './geometry';
import { computeKpis } from './kpis';
import { baseMerit } from './merit';
import { RULES } from './rules';
import { loadTransfer } from './rules/crushLimit';
import { orientationsFor } from './rules/orientation';
import { isPassiveShipper } from './rules/temperature';
import { loadSequence } from './sequence';
import type {
  Candidate,
  PackContext,
  PackResult,
  PackRule,
  PackState,
  PackUnit,
  Point3,
  RuleId,
} from './types';

export function createState(vehicle: Vehicle): PackState {
  return {
    vehicle,
    placed: [],
    totalWeightKg: 0,
    maxXByStop: new Map(),
    minXEndByStop: new Map(),
    grid: new Map(),
    activeClasses: new Map(),
    hazmatIdx: [],
  };
}

/** Add a candidate to the state. Shared by the packer, the baseline and the audit. */
export function commit(c: Candidate, s: PackState): void {
  const support = getSupport(c, s);
  for (const [idx, kg] of loadTransfer(c, s)) s.placed[idx]!.loadOnTopKg += kg;
  const idx = s.placed.length;
  const placed = {
    x: c.x,
    y: c.y,
    z: c.z,
    l: c.l,
    w: c.w,
    h: c.h,
    unit: c.unit,
    compartmentId: c.compartment?.id ?? compartmentAt(c.x, c.l, s.vehicle),
    supporters: support.supporters,
    loadOnTopKg: 0,
    order: idx,
  };
  s.placed.push(placed);
  gridInsert(s.grid, placed, idx);
  s.totalWeightKg += c.unit.item.weightKg;
  const stop = c.unit.dropStop;
  s.maxXByStop.set(stop, Math.max(s.maxXByStop.get(stop) ?? -Infinity, c.x));
  s.minXEndByStop.set(stop, Math.min(s.minXEndByStop.get(stop) ?? Infinity, c.x + c.l));
  if (!isPassiveShipper(c.unit.item))
    s.activeClasses.set(c.unit.item.tempClass, (s.activeClasses.get(c.unit.item.tempClass) ?? 0) + 1);
  if (c.unit.item.hazmatClass) s.hazmatIdx.push(idx);
}

function compartmentAt(x: number, l: number, v: Vehicle): string | undefined {
  return v.compartments?.find((k) => x >= k.fromM - EPS && x + l <= k.toM + EPS)?.id;
}

export function activeRules(ctx: PackContext): { hard: PackRule[]; soft: PackRule[]; final: PackRule[] } {
  const on = (r: PackRule) => r.locked || ctx.enabled.has(r.id);
  return {
    hard: RULES.filter((r) => r.hard && r.check && on(r)),
    soft: RULES.filter((r) => !r.hard && r.check && on(r)),
    final: RULES.filter((r) => r.finalize && on(r)),
  };
}

export function frontLimit(v: Vehicle, ctx: PackContext): number {
  return v.reefer && ctx.enabled.has('reeferAirflow') ? v.reefer.frontAirGapM : 0;
}

function seedPoints(v: Vehicle, ctx: PackContext): Point3[] {
  const fx = frontLimit(v, ctx);
  const pts: Point3[] = [{ x: fx, y: 0, z: 0 }];
  for (const c of v.compartments ?? []) if (c.fromM > fx) pts.push({ x: c.fromM, y: 0, z: 0 });
  return pts;
}

/** Extra candidate points against the rear doors, so CRITICAL items can sit there in a part-empty vehicle. */
function doorPoints(
  unit: PackUnit,
  dims: [number, number, number][],
  s: PackState,
  ctx: PackContext,
): Point3[] {
  if (!ctx.enabled.has('criticalNearDoor') || unit.item.priority !== 'CRITICAL') return [];
  const v = s.vehicle;
  const rear = v.innerLengthM - (v.reefer && ctx.enabled.has('reeferAirflow') ? v.reefer.rearDoorGapM : 0);
  const out: Point3[] = [];
  for (const [l, w] of dims) {
    const x = rear - l;
    if (x < 0) continue;
    for (const y of [0, v.innerWidthM - w, (v.innerWidthM - w) / 2]) {
      if (y < 0) continue;
      out.push({ x, y, z: 0 });
      const z = projectDown({ x: x + l / 2, y: y + w / 2, z: v.innerHeightM }, s);
      if (z > 0) out.push({ x, y, z });
    }
  }
  return out;
}

export interface PackSingleOutput extends PackResult {
  rejectCounts: Map<RuleId, number>;
}

export function packSingle(units: PackUnit[], vehicle: Vehicle, ctx: PackContext): PackSingleOutput {
  const s = createState(vehicle);
  const eps = new ExtremePointSet(seedPoints(vehicle, ctx));
  const { hard, soft, final } = activeRules(ctx);
  const fx = frontLimit(vehicle, ctx);
  const L = vehicle.innerLengthM;
  const W = vehicle.innerWidthM;
  const H = vehicle.innerHeightM;
  const leftover: PackUnit[] = [];
  const unplaced: LoadPlan['unplaced'] = [];
  const rejectCounts = new Map<RuleId, number>();
  let penaltySum = 0;
  // Usable height (reefer load line) and, per position in the order, the smallest dimension of any
  // unit still to come: gaps narrower than that can never be filled.
  const Heff = vehicle.reefer && ctx.enabled.has('reeferAirflow') ? H - vehicle.reefer.topClearanceM : H;
  const minDimAfter = new Array<number>(units.length + 1).fill(Infinity);
  for (let i = units.length - 1; i >= 0; i--) {
    const it = units[i]!.item;
    minDimAfter[i] = Math.min(minDimAfter[i + 1]!, it.lengthM, it.widthM, it.heightM);
  }

  for (let ui = 0; ui < units.length; ui++) {
    const unit = units[ui]!;
    const dims = orientationsFor(unit.item, ctx);
    const fitsEmpty = dims.some(([l, w, h]) => l <= L + EPS && w <= W + EPS && h <= H + EPS);
    if (!fitsEmpty) {
      leftover.push(unit);
      unplaced.push({ itemId: unit.item.id, reason: 'Larger than the vehicle in every allowed orientation' });
      continue;
    }

    const candidates: { c: Candidate; m: number }[] = [];
    const points = [...eps.list(), ...doorPoints(unit, dims, s, ctx)];
    for (const p of points) {
      for (const [l, w, h] of dims) {
        if (p.x + l > L + EPS || p.y + w > W + EPS || p.z + h > H + EPS) continue;
        const c: Candidate = { x: p.x, y: p.y, z: p.z, l, w, h, unit };
        candidates.push({ c, m: baseMerit(c) });
      }
    }
    candidates.sort((a, b) => a.m - b.m);

    let best: Candidate | null = null;
    let bestTotal = Infinity;
    let bestPenalty = 0;
    const localRejects = new Map<RuleId, string>();
    for (const { c, m } of candidates) {
      if (m >= bestTotal) break;
      let failed = false;
      for (const r of hard) {
        const v = r.check!(c, s, ctx);
        if (!v.ok) {
          failed = true;
          rejectCounts.set(r.id, (rejectCounts.get(r.id) ?? 0) + 1);
          if (!localRejects.has(r.id)) localRejects.set(r.id, v.reason ?? r.label);
          break;
        }
      }
      if (failed) continue;
      let penalty = 0;
      for (const r of soft) penalty += r.check!(c, s, ctx).penalty ?? 0;
      const total = m + penalty + residualWaste(c, W, Heff, minDimAfter[ui + 1]!) * RESIDUAL_WEIGHT;
      if (total < bestTotal) {
        bestTotal = total;
        best = c;
        bestPenalty = penalty;
      }
    }

    if (best) {
      commit(best, s);
      penaltySum += bestPenalty;
      eps.update(best, s, fx);
    } else {
      leftover.push(unit);
      unplaced.push({ itemId: unit.item.id, reason: pickReason(localRejects, s, unit) });
    }
  }

  return { ...finishPlan(s, ctx, unplaced, final), state: s, leftover, penaltySum, rejectCounts };
}

/** Merit units per m³ of space a placement leaves unusable against the roof or side wall. */
const RESIDUAL_WEIGHT = 20;

/**
 * Residual-space tie-break: volume of the gap left between the box and the roof (or load line) and
 * between the box and the far side wall, counted only when that gap is narrower than any unit
 * still to be loaded, so it can never be filled.
 */
export function residualWaste(c: Candidate, W: number, Heff: number, minDim: number): number {
  let waste = 0;
  const gh = Heff - (c.z + c.h);
  if (gh > EPS && gh < minDim) waste += gh * c.l * c.w;
  const gw = W - (c.y + c.w);
  if (gw > EPS && gw < minDim) waste += gw * c.l * c.h;
  return waste;
}

function pickReason(rejects: Map<RuleId, string>, s: PackState, unit: PackUnit): string {
  if (s.totalWeightKg + unit.item.weightKg > s.vehicle.maxPayloadKg && rejects.has('payload'))
    return 'Payload limit reached';
  // Prefer the most specific rule over generic space reasons.
  const order: RuleId[] = [
    'temperature',
    'hazmatSegregation',
    'multiDropLifo',
    'reeferAirflow',
    'crushLimit',
    'fragile',
    'support',
  ];
  for (const id of order) if (rejects.has(id)) return rejects.get(id)!;
  return 'No free space left';
}

export function finishPlan(
  s: PackState,
  ctx: PackContext,
  unplaced: LoadPlan['unplaced'],
  final: PackRule[] = activeRules(ctx).final,
): { plan: LoadPlan } {
  const steps = loadSequence(s.placed);
  const placements: Placement[] = s.placed.map((p, i) => {
    const pl: Placement = {
      itemId: p.unit.item.id,
      instance: p.unit.instance,
      x: round(p.x),
      y: round(p.y),
      z: round(p.z),
      l: round(p.l),
      w: round(p.w),
      h: round(p.h),
      loadStep: steps[i]!,
    };
    if (p.compartmentId) pl.compartmentId = p.compartmentId;
    return pl;
  });
  placements.sort((a, b) => a.loadStep - b.loadStep);
  const warnings: string[] = [];
  for (const r of final) warnings.push(...r.finalize!(s, ctx));
  if (unplaced.length)
    warnings.unshift(
      `${unplaced.length} unit${unplaced.length === 1 ? '' : 's'} could not be loaded in this vehicle`,
    );
  return {
    plan: {
      vehicleId: s.vehicle.id,
      placements,
      unplaced,
      kpis: computeKpis(s.placed, s.vehicle, ctx.params.distanceKm, unplaced.length > 0),
      warnings,
    },
  };
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;
