/**
 * "Manual-style" baseline for comparison: first-fit layer loading in the order the lines were
 * entered, no rotation and none of the optimizer's stacking, fragility, crush, stop, critical or
 * hazmat rules. Rows go across the width and step toward the doors; when the floor is full the
 * loader starts the next layer from the front. Like a real crew it only puts a box where it is
 * stable (75% base support), stays below the reefer load line and keeps goods in their
 * temperature compartment, so the comparison is about planning quality, not compliance.
 * An audit then counts which of the optimizer's rules the manual plan breaks.
 */
import type { LoadPlan, Vehicle } from '@/types/domain';
import { EPS, getSupport } from './geometry';
import { activeRules, commit, createState, finishPlan } from './packer';
import { compatibleCompartments } from './rules/temperature';
import type { Candidate, PackContext, PackResult, PackState, PackUnit, RuleId } from './types';

const MIN_SUPPORT = 0.75;

function maxTopUnder(c: { x: number; y: number; l: number; w: number }, s: PackState): number {
  let top = 0;
  for (const p of s.placed) {
    const ox = Math.min(c.x + c.l, p.x + p.l) - Math.max(c.x, p.x);
    const oy = Math.min(c.y + c.w, p.y + p.w) - Math.max(c.y, p.y);
    if (ox > EPS && oy > EPS) top = Math.max(top, p.z + p.h);
  }
  return top;
}

interface Region {
  x0: number;
  x1: number;
  compartmentId?: string;
  x: number;
  y: number;
  rowDepth: number;
  /** Floor passes completed; a crew does at most a few passes before giving up. */
  passes: number;
}

export function baselinePack(
  units: PackUnit[],
  vehicle: Vehicle,
  ctx: PackContext,
): PackResult & { violations: Map<RuleId, number> } {
  const s = createState(vehicle);
  const W = vehicle.innerWidthM;
  const r = vehicle.reefer;
  const Heff = r ? vehicle.innerHeightM - r.topClearanceM : vehicle.innerHeightM;
  const front = r ? r.frontAirGapM : 0;
  const rear = vehicle.innerLengthM - (r ? r.rearDoorGapM : 0);
  const regions: Region[] = vehicle.compartments?.length
    ? vehicle.compartments.map((c) => ({
        x0: Math.max(c.fromM, front),
        x1: Math.min(c.toM, rear),
        compartmentId: c.id,
        x: 0,
        y: 0,
        rowDepth: 0,
        passes: 0,
      }))
    : [{ x0: front, x1: rear, x: 0, y: 0, rowDepth: 0, passes: 0 }];
  for (const g of regions) g.x = g.x0;

  const leftover: PackUnit[] = [];
  const unplaced: LoadPlan['unplaced'] = [];

  for (const unit of units) {
    const { lengthM: l, widthM: w, heightM: h } = unit.item;
    if (s.totalWeightKg + unit.item.weightKg > vehicle.maxPayloadKg) {
      leftover.push(unit);
      unplaced.push({ itemId: unit.item.id, reason: 'Payload limit reached' });
      continue;
    }
    let g = regions[0]!;
    if (vehicle.compartments?.length) {
      const ok = compatibleCompartments(unit.item, vehicle.compartments);
      const found = regions.find((x) => x.compartmentId === ok[0]?.id);
      if (!found) {
        leftover.push(unit);
        unplaced.push({ itemId: unit.item.id, reason: 'No compartment of this temperature class' });
        continue;
      }
      g = found;
    }
    let placed = false;
    // Walk the cursor forward slot by slot until the box sits stably or the crew gives up.
    for (let guard = 0; guard < 400 && !placed && g.passes < 4; guard++) {
      if (g.y + w > W + EPS) {
        g.x += Math.max(g.rowDepth, 0.05);
        g.y = 0;
        g.rowDepth = 0;
      }
      if (g.x + l > g.x1 + EPS) {
        g.x = g.x0;
        g.y = 0;
        g.rowDepth = 0;
        g.passes++;
        continue;
      }
      const z = maxTopUnder({ x: g.x, y: g.y, l, w }, s);
      const c = { x: g.x, y: g.y, z, l, w, h, unit } as Candidate;
      const stable = z <= EPS || getSupport(c, s).supportedFraction >= MIN_SUPPORT;
      if (z + h <= Heff + EPS && stable) {
        commit(c, s);
        placed = true;
      }
      g.y += w;
      g.rowDepth = Math.max(g.rowDepth, l);
    }
    if (!placed) {
      leftover.push(unit);
      unplaced.push({ itemId: unit.item.id, reason: 'No space left (manual layering)' });
    }
  }

  const violations = auditState(s, ctx);
  const { plan } = finishPlan(s, ctx, unplaced);
  const broken = [...violations.entries()].filter(([, n]) => n > 0);
  if (broken.length)
    plan.warnings.push(
      `Manual plan breaks ${broken.reduce((t, [, n]) => t + n, 0)} rule checks (${broken.map(([id, n]) => `${id} ×${n}`).join(', ')})`,
    );
  return { plan, state: s, leftover, penaltySum: 0, violations };
}

/** Replay a finished state box by box through the enabled hard rules and count violations. */
export function auditState(s: PackState, ctx: PackContext): Map<RuleId, number> {
  const replay = createState(s.vehicle);
  const { hard } = activeRules(ctx);
  const counts = new Map<RuleId, number>();
  for (const p of s.placed) {
    const c: Candidate = { x: p.x, y: p.y, z: p.z, l: p.l, w: p.w, h: p.h, unit: p.unit };
    for (const r of hard) {
      if (r.locked) continue;
      if (!r.check!(c, replay, ctx).ok) counts.set(r.id, (counts.get(r.id) ?? 0) + 1);
    }
    commit(c, replay);
  }
  return counts;
}
