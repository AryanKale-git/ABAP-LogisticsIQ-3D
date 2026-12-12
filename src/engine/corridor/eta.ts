/**
 * Simple per-segment speed model for green-corridor ETAs. Illustrative, not a traffic model.
 *
 *   normal traffic:  t = freeFlow × congestion(road, period) + junctions × P(red) × redWait
 *   green corridor:  t = freeFlow × corridorFactor          (traffic held, signals held green)
 *
 * The free-flow time comes from the router; congestion multipliers are seed values.
 */
import { createRng } from '@/lib/rng';
import type { CheckpointFeature, CorridorRoute, LngLat, RouteSegment } from './types';

export type Period = 'PEAK' | 'OFF_PEAK' | 'NIGHT';

export const PERIOD_LABEL: Record<Period, string> = {
  PEAK: 'Evening peak (18:30)',
  OFF_PEAK: 'Midday (13:00)',
  NIGHT: 'Night (02:00)',
};

const CONGESTION: Record<Period, { arterial: number; highway: number; pRed: number }> = {
  PEAK: { arterial: 2.3, highway: 1.7, pRed: 0.6 },
  OFF_PEAK: { arterial: 1.5, highway: 1.2, pRed: 0.5 },
  NIGHT: { arterial: 1.05, highway: 1.0, pRed: 0.3 },
};
const RED_WAIT_S = 45;
/** Share of router-reported junctions that are signalised (most are minor side-road joins). */
export const SIGNALISED_SHARE = 0.25;
/** Ambulance on a cleared road beats the car free-flow estimate. */
const CORRIDOR_FACTOR = 0.82;

export const isHighway = (name: string) =>
  /expressway|flyover|bridge|\bnh\s?\d|highway|ring road/i.test(name);

export function segmentTimeS(seg: RouteSegment, mode: 'NORMAL' | 'CORRIDOR', period: Period): number {
  if (mode === 'CORRIDOR') return seg.freeFlowS * CORRIDOR_FACTOR;
  const c = CONGESTION[period];
  const factor = isHighway(seg.name) ? c.highway : c.arterial;
  return seg.freeFlowS * factor + seg.junctions * SIGNALISED_SHARE * c.pRed * RED_WAIT_S;
}

export function routeTimeS(segs: RouteSegment[], mode: 'NORMAL' | 'CORRIDOR', period: Period): number {
  return segs.reduce((t, s) => t + segmentTimeS(s, mode, period), 0);
}

export const corridorLine = (r: CorridorRoute) => {
  const f = r.features.find((x) => x.properties.role === 'corridor');
  if (!f || f.geometry.type !== 'LineString') throw new Error('Route has no corridor line');
  return f as Extract<CorridorRoute['features'][number], { properties: { role: 'corridor' } }>;
};
export const normalLine = (r: CorridorRoute) =>
  (r.features.find((x) => x.properties.role === 'normal') ?? corridorLine(r)) as ReturnType<
    typeof corridorLine
  >;
export const checkpointsOf = (r: CorridorRoute) =>
  r.features.filter((x): x is CheckpointFeature => x.properties.role === 'checkpoint');

export interface EtaComparison {
  normalS: number;
  corridorS: number;
  savedS: number;
  normalDistanceM: number;
  corridorDistanceM: number;
  signals: number;
}

export function compareEta(route: CorridorRoute, period: Period): EtaComparison {
  const c = corridorLine(route).properties;
  const n = normalLine(route).properties;
  const normalS = routeTimeS(n.segments, 'NORMAL', period);
  const corridorS = routeTimeS(c.segments, 'CORRIDOR', period);
  return {
    normalS,
    corridorS,
    savedS: normalS - corridorS,
    normalDistanceM: n.distanceM,
    corridorDistanceM: c.distanceM,
    signals: Math.round(c.segments.reduce((s, x) => s + x.junctions, 0) * SIGNALISED_SHARE),
  };
}

/** Elapsed corridor time (s) when the vehicle reaches `distanceM` along the corridor. */
export function timeAtDistance(segs: RouteSegment[], distanceM: number, period: Period): number {
  let t = 0;
  for (const s of segs) {
    const segT = segmentTimeS(s, 'CORRIDOR', period);
    if (distanceM >= s.startM + s.distanceM) t += segT;
    else {
      t += (segT * Math.max(0, distanceM - s.startM)) / Math.max(1, s.distanceM);
      break;
    }
  }
  return t;
}

/** Distance along the corridor (m) after `elapsedS` seconds. */
export function distanceAtTime(segs: RouteSegment[], elapsedS: number, period: Period): number {
  let t = 0;
  for (const s of segs) {
    const segT = segmentTimeS(s, 'CORRIDOR', period);
    if (t + segT >= elapsedS) return s.startM + (s.distanceM * (elapsedS - t)) / Math.max(1e-9, segT);
    t += segT;
  }
  const last = segs[segs.length - 1];
  return last ? last.startM + last.distanceM : 0;
}

export interface CheckpointPass {
  id: string;
  name: string;
  road: string;
  location: LngLat;
  distanceM: number;
  plannedS: number;
  /** Simulated actual pass time (s from departure). */
  actualS: number;
  /** True when traffic police held the signals in time. */
  signalsHeld: boolean;
}

/**
 * Planned vs simulated actual checkpoint times. Actual = plan ± a little noise; with the given
 * seed one junction may be cleared late (signals not yet held), costing 30–90 s.
 */
export function checkpointTimeline(route: CorridorRoute, period: Period, seed: number): CheckpointPass[] {
  const segs = corridorLine(route).properties.segments;
  const rng = createRng(seed);
  const lateIdx = rng.chance(0.7) ? rng.int(0, Math.max(0, checkpointsOf(route).length - 1)) : -1;
  let carry = 0;
  return checkpointsOf(route).map((c, i) => {
    const plannedS = timeAtDistance(segs, c.properties.distanceFromStartM, period);
    const held = i !== lateIdx;
    carry += rng.normal(0, 8) + (held ? 0 : rng.int(30, 90));
    return {
      id: c.properties.id,
      name: c.properties.name,
      road: c.properties.road,
      location: c.geometry.coordinates,
      distanceM: c.properties.distanceFromStartM,
      plannedS,
      actualS: Math.max(1, plannedS + carry),
      signalsHeld: held,
    };
  });
}

/** Point on a polyline at a distance from its start (equirectangular approximation). */
export function pointAlong(coords: LngLat[], distanceM: number): LngLat {
  const R = 6371000;
  const rad = Math.PI / 180;
  let left = distanceM;
  for (let i = 1; i < coords.length; i++) {
    const [x1, y1] = coords[i - 1]!;
    const [x2, y2] = coords[i]!;
    const dx = (x2 - x1) * rad * Math.cos(((y1 + y2) / 2) * rad) * R;
    const dy = (y2 - y1) * rad * R;
    const d = Math.hypot(dx, dy);
    if (left <= d) {
      const f = d ? left / d : 0;
      return [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f];
    }
    left -= d;
  }
  return coords[coords.length - 1]!;
}
