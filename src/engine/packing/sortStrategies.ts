/**
 * Item ordering before packing. Default (spec §6.2): compartment → drop stop (later stops first)
 * → priority (CRITICAL last when it must sit near the doors) → non-fragile before fragile →
 * weight desc → volume desc.
 */
import type { Compartment, Vehicle } from '@/types/domain';
import type { PackContext, PackUnit } from './types';
import { compatibleCompartments } from './rules/temperature';

export type SortStrategyId = 'default' | 'volumeDesc' | 'weightDesc' | 'baseAreaDesc' | 'heightDesc';

const vol = (u: PackUnit) => u.item.lengthM * u.item.widthM * u.item.heightM;
const base = (u: PackUnit) => u.item.lengthM * u.item.widthM;

export function compartmentIndex(u: PackUnit, vehicle: Vehicle): number {
  const comps: Compartment[] = vehicle.compartments ?? [];
  if (comps.length === 0) return 0;
  const ok = compatibleCompartments(u.item, comps);
  return ok.length ? comps.indexOf(ok[0]!) : comps.length;
}

/** Major group key that improvement moves must respect. */
export function groupKey(u: PackUnit, vehicle: Vehicle, ctx: PackContext): string {
  const comp = compartmentIndex(u, vehicle);
  const stop = ctx.enabled.has('multiDropLifo') ? u.dropStop : 0;
  const crit = ctx.enabled.has('criticalNearDoor') && u.item.priority === 'CRITICAL' ? 1 : 0;
  return `${comp}|${-stop}|${crit}`;
}

const secondary: Record<SortStrategyId, (a: PackUnit, b: PackUnit) => number> = {
  default: (a, b) =>
    Number(a.item.fragile) - Number(b.item.fragile) || b.item.weightKg - a.item.weightKg || vol(b) - vol(a),
  volumeDesc: (a, b) => Number(a.item.fragile) - Number(b.item.fragile) || vol(b) - vol(a),
  weightDesc: (a, b) => b.item.weightKg - a.item.weightKg || vol(b) - vol(a),
  baseAreaDesc: (a, b) =>
    Number(a.item.fragile) - Number(b.item.fragile) || base(b) - base(a) || b.item.heightM - a.item.heightM,
  heightDesc: (a, b) =>
    Number(a.item.fragile) - Number(b.item.fragile) || b.item.heightM - a.item.heightM || base(b) - base(a),
};

export function sortUnits(
  units: PackUnit[],
  vehicle: Vehicle,
  ctx: PackContext,
  strategy: SortStrategyId = 'default',
): PackUnit[] {
  const keyed = units.map((u) => ({ u, g: groupKey(u, vehicle, ctx) }));
  keyed.sort((a, b) => {
    if (a.g !== b.g) return compareGroup(a.g, b.g);
    return secondary[strategy](a.u, b.u) || a.u.uid.localeCompare(b.u.uid);
  });
  return keyed.map((k) => k.u);
}

function compareGroup(a: string, b: string): number {
  const pa = a.split('|').map(Number);
  const pb = b.split('|').map(Number);
  for (let i = 0; i < pa.length; i++) if (pa[i] !== pb[i]) return pa[i]! - pb[i]!;
  return 0;
}
