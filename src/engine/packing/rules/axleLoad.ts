import { axleLoads } from '@/engine/physics/axleLoad';
import { centreOfGravity } from '@/engine/physics/cog';
import type { PackRule } from '../types';

/**
 * Two-support beam model: axleGroupKg = W·(cogX − kingpin)/(axleGroup − kingpin),
 * kingpinKg = W − axleGroupKg. Checked on the finished plan; raises warnings, never rejects a box.
 */
export const axleLoadRule: PackRule = {
  id: 'axleLoad',
  label: 'Axle loads',
  description:
    'Estimates kingpin / front-axle and rear-axle-group loads from the centre of gravity and warns on overload.',
  hard: false,
  finalize: (s) => {
    const v = s.vehicle;
    if (v.kingpinPosM === undefined || v.axleGroupPosM === undefined || s.placed.length === 0) return [];
    const cog = centreOfGravity(s.placed.map((p) => ({ ...p, weightKg: p.unit.item.weightKg })));
    const loads = axleLoads(cog.totalKg, cog.x, v.kingpinPosM, v.axleGroupPosM);
    const out: string[] = [];
    if (v.maxKingpinKg !== undefined && loads.kingpinKg > v.maxKingpinKg)
      out.push(
        `Front support overloaded: ${Math.round(loads.kingpinKg)} kg (limit ${v.maxKingpinKg} kg). Move weight toward the rear.`,
      );
    if (v.maxAxleGroupKg !== undefined && loads.axleGroupKg > v.maxAxleGroupKg)
      out.push(
        `Rear axle group overloaded: ${Math.round(loads.axleGroupKg)} kg (limit ${v.maxAxleGroupKg} kg). Move weight forward.`,
      );
    if (loads.kingpinKg < 0)
      out.push('Centre of gravity is behind the rear axles: the front would lift. Move weight forward.');
    return out;
  },
};
