/**
 * Viability window for corridor cargo (illustrative seed values, not clinical guidance).
 * The clock starts before departure (retrieval and packing) and must also cover the handover
 * at the receiving hospital.
 */
export interface Window {
  minHours: number;
  maxHours: number;
}

export type ViabilityStatus = 'COMFORTABLE' | 'TIGHT' | 'AT_RISK' | 'EXCEEDED';

export interface ViabilityResult {
  /** Minutes from the start of the window to handover at the destination. */
  totalAtHandoverMin: number;
  /** Minutes left against the lower bound of the window at handover. */
  marginMin: number;
  status: ViabilityStatus;
  text: string;
}

export function viability(
  w: Window,
  beforeDepartureMin: number,
  travelMin: number,
  handoverMin: number,
): ViabilityResult {
  const total = beforeDepartureMin + travelMin + handoverMin;
  const lo = w.minHours * 60;
  const hi = w.maxHours * 60;
  const margin = lo - total;
  const status: ViabilityStatus =
    total > hi ? 'EXCEEDED' : total > lo ? 'AT_RISK' : margin < lo * 0.25 ? 'TIGHT' : 'COMFORTABLE';
  const text = {
    COMFORTABLE: 'Comfortable: handover well inside the shortest window.',
    TIGHT: 'Tight: inside the window but with little margin.',
    AT_RISK: 'At risk: past the shortest window, still inside the longest.',
    EXCEEDED: 'Exceeded: handover after the longest window.',
  }[status];
  return { totalAtHandoverMin: total, marginMin: margin, status, text };
}
