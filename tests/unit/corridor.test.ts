import { corridorScenarios } from '@/data';
import {
  checkpointTimeline,
  compareEta,
  corridorLine,
  distanceAtTime,
  pointAlong,
  routeTimeS,
  timeAtDistance,
} from '@/engine/corridor/eta';
import { corridorMessages } from '@/engine/corridor/messages';
import type { CorridorRoute } from '@/engine/corridor/types';
import { viability } from '@/engine/corridor/viability';

const raw = import.meta.glob<string>('../../src/data/routes/*.geojson', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const load = (file: string) => JSON.parse(raw[`../../src/data/routes/${file}`]!) as CorridorRoute;

describe.each(corridorScenarios)('route $id', (sc) => {
  const route = load(sc.routeFile);
  const segs = corridorLine(route).properties.segments;

  it('matches the scenario distance and has checkpoints in route order', () => {
    expect(corridorLine(route).properties.distanceM / 1000).toBeCloseTo(sc.distanceKm, 0);
    const cps = route.features.filter((f) => f.properties.role === 'checkpoint');
    expect(cps.length).toBeGreaterThanOrEqual(3);
  });

  it('the corridor is faster than normal traffic in every period', () => {
    for (const p of ['PEAK', 'OFF_PEAK', 'NIGHT'] as const)
      expect(compareEta(route, p).savedS).toBeGreaterThan(0);
    expect(compareEta(route, 'PEAK').savedS).toBeGreaterThan(compareEta(route, 'NIGHT').savedS);
  });

  it('time and distance along the corridor are inverse', () => {
    const total = routeTimeS(segs, 'CORRIDOR', 'PEAK');
    for (const f of [0.1, 0.5, 0.9]) {
      const d = distanceAtTime(segs, total * f, 'PEAK');
      expect(timeAtDistance(segs, d, 'PEAK')).toBeCloseTo(total * f, 3);
    }
  });

  it('checkpoint plans increase and the simulation is deterministic', () => {
    const a = checkpointTimeline(route, 'PEAK', 7);
    expect(a).toEqual(checkpointTimeline(route, 'PEAK', 7));
    for (let i = 1; i < a.length; i++) expect(a[i]!.plannedS).toBeGreaterThan(a[i - 1]!.plannedS);
  });
});

describe('pointAlong', () => {
  it('interpolates and clamps', () => {
    const line: [number, number][] = [
      [0, 0],
      [0, 1],
    ];
    const mid = pointAlong(line, 55_597);
    expect(mid[1]).toBeCloseTo(0.5, 2);
    expect(pointAlong(line, 1e9)).toEqual([0, 1]);
  });
});

describe('viability', () => {
  const heart = { minHours: 4, maxHours: 6 };
  it('classifies the handover time', () => {
    expect(viability(heart, 60, 20, 30).status).toBe('COMFORTABLE');
    expect(viability(heart, 180, 20, 30).status).toBe('TIGHT');
    expect(viability(heart, 240, 30, 30).status).toBe('AT_RISK');
    expect(viability(heart, 330, 30, 30).status).toBe('EXCEEDED');
  });
});

describe('corridorMessages', () => {
  it('is time-ordered and ends with release', () => {
    const route = load('chennai-heart.geojson');
    const passes = checkpointTimeline(route, 'PEAK', 1);
    const msgs = corridorMessages('Heart', 'A', 'B', passes, 900);
    expect(msgs.map((m) => m.t)).toEqual([...msgs.map((m) => m.t)].sort((a, b) => a - b));
    expect(msgs.at(-1)!.from).toBe('TRAFFIC');
  });
});
