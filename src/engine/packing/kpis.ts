import { axleLoads } from '@/engine/physics/axleLoad';
import { centreOfGravity } from '@/engine/physics/cog';
import { tripCo2Kg, tripCostInr } from '@/engine/emissions/co2';
import type { LimitedBy, PlanKpis, Vehicle } from '@/types/domain';
import type { PlacedBox } from './types';

/** Above this fill a dimension counts as the binding constraint. */
const BINDING = 0.85;

export function computeKpis(
  placed: PlacedBox[],
  vehicle: Vehicle,
  distanceKm: number,
  hasLeftover: boolean,
): PlanKpis {
  const capVol = vehicle.innerLengthM * vehicle.innerWidthM * vehicle.innerHeightM;
  const vol = placed.reduce((s, p) => s + p.l * p.w * p.h, 0);
  const cog = centreOfGravity(placed.map((p) => ({ ...p, weightKg: p.unit.item.weightKg })));
  const volFrac = capVol > 0 ? vol / capVol : 0;
  const wFrac = vehicle.maxPayloadKg > 0 ? cog.totalKg / vehicle.maxPayloadKg : 0;
  const kpis: PlanKpis = {
    volumeFillPct: round(volFrac * 100),
    weightFillPct: round(wFrac * 100),
    limitedBy: limitedBy(volFrac, wFrac, hasLeftover),
    cogXM: round(cog.x, 3),
    costPerUnitInr: placed.length
      ? round(tripCostInr(distanceKm, vehicle.costPerKmInr, vehicle.fixedTripCostInr) / placed.length)
      : 0,
    co2Kg: round(tripCo2Kg(distanceKm, vehicle.co2KgPerKm, wFrac), 1),
  };
  if (vehicle.kingpinPosM !== undefined && vehicle.axleGroupPosM !== undefined && cog.totalKg > 0) {
    const a = axleLoads(cog.totalKg, cog.x, vehicle.kingpinPosM, vehicle.axleGroupPosM);
    kpis.kingpinKg = Math.round(a.kingpinKg);
    kpis.axleGroupKg = Math.round(a.axleGroupKg);
  }
  return kpis;
}

export function limitedBy(volFrac: number, weightFrac: number, hasLeftover: boolean): LimitedBy {
  const v = volFrac >= BINDING;
  const w = weightFrac >= BINDING;
  if (v && w) return 'BOTH';
  if (v) return 'SPACE';
  if (w) return 'WEIGHT';
  if (hasLeftover) return volFrac >= weightFrac ? 'SPACE' : 'WEIGHT';
  return 'NONE';
}

const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
