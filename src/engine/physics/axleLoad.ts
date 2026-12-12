/**
 * Two-support beam model for cargo load distribution (spec §6.2):
 *   axleGroupKg = W · (cogX − kingpin) / (axleGroup − kingpin)
 *   kingpinKg   = W − axleGroupKg
 * Positions are measured from the front wall of the cargo space (m). For rigid trucks the
 * "kingpin" is the front axle, which sits in front of the cargo box (negative position).
 * Only the cargo is modelled; the vehicle's own tare is ignored. Illustrative.
 */
export interface AxleLoads {
  kingpinKg: number;
  axleGroupKg: number;
}

export function axleLoads(
  totalKg: number,
  cogX: number,
  kingpinPosM: number,
  axleGroupPosM: number,
): AxleLoads {
  const span = axleGroupPosM - kingpinPosM;
  if (span <= 0) throw new Error('Axle group must be behind the kingpin');
  const axleGroupKg = (totalKg * (cogX - kingpinPosM)) / span;
  return { axleGroupKg, kingpinKg: totalKg - axleGroupKg };
}
