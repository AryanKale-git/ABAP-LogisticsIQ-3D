/**
 * Dev-time route fetcher for the Green Corridor page.
 *
 *   npm run fetch-routes            # all scenarios
 *   npm run fetch-routes -- pune-liver
 *
 * Fetches each route ONCE from the public OSRM demo server and saves it as GeoJSON in
 * src/data/routes/, so the app has no runtime dependency on a routing API. The demo server is
 * for light use only (https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server): this script
 * sends one request per scenario, one second apart, with an identifying User-Agent. Route data
 * © OpenStreetMap contributors (ODbL).
 *
 * If the request fails, a fallback route is written from hand-picked waypoints (straight
 * segments, 28 km/h free-flow), so the app always has something to draw.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

type LngLat = [number, number];

interface RouteSpec {
  id: string;
  origin: LngLat;
  destination: LngLat;
  /** Fallback path if the routing service is unavailable (includes origin and destination). */
  fallback: LngLat[];
}

// Neighbourhood-level coordinates for the fictional hospitals (not real facilities).
const SPECS: RouteSpec[] = [
  {
    id: 'chennai-heart',
    origin: [80.2824, 13.0604],
    destination: [80.2206, 13.0108],
    fallback: [
      [80.2824, 13.0604],
      [80.2649, 13.0535],
      [80.2497, 13.0418],
      [80.2337, 13.0259],
      [80.2206, 13.0108],
    ],
  },
  {
    id: 'pune-liver',
    origin: [73.8411, 18.5164],
    destination: [73.926, 18.5089],
    fallback: [
      [73.8411, 18.5164],
      [73.8567, 18.5196],
      [73.8762, 18.5145],
      [73.9002, 18.5071],
      [73.926, 18.5089],
    ],
  },
  {
    id: 'delhi-blood',
    origin: [77.2167, 28.6315],
    destination: [77.0266, 28.4595],
    fallback: [
      [77.2167, 28.6315],
      [77.1855, 28.5921],
      [77.1471, 28.5535],
      [77.0882, 28.5025],
      [77.0266, 28.4595],
    ],
  },
];

const OSRM = 'https://router.project-osrm.org/route/v1/driving';
const UA = 'LoadLens3D-dev-route-fetch/1.0 (educational demo, one-off fetch)';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'routes');

interface OsrmStep {
  distance: number;
  duration: number;
  name: string;
  ref?: string;
  maneuver: { location: LngLat; type: string };
  intersections?: { bearings: number[] }[];
  geometry: { coordinates: LngLat[] };
}
interface OsrmRoute {
  distance: number;
  duration: number;
  geometry: { coordinates: LngLat[] };
  legs: { steps: OsrmStep[] }[];
}

const r5 = (n: number) => Math.round(n * 1e5) / 1e5;
const round = (c: LngLat[]): LngLat[] => c.map(([x, y]) => [r5(x), r5(y)]);

function haversineM([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Road segments with free-flow time and the number of signalised-looking junctions (≥3 arms). */
function segmentsOf(route: OsrmRoute) {
  let at = 0;
  const segs = route.legs
    .flatMap((l) => l.steps)
    .filter((s) => s.distance > 0)
    .map((s) => {
      const seg = {
        name: s.name || s.ref || 'Unnamed road',
        distanceM: Math.round(s.distance),
        freeFlowS: Math.round(s.duration),
        junctions: (s.intersections ?? []).filter((i) => i.bearings.length >= 3).length,
        startM: Math.round(at),
        location: [r5(s.maneuver.location[0]), r5(s.maneuver.location[1])] as LngLat,
      };
      at += s.distance;
      return seg;
    });
  // Merge consecutive steps on the same road, absorbing short unnamed links (slip roads,
  // U-turn gaps) into the road before them.
  const merged: typeof segs = [];
  for (const s of segs) {
    const prev0 = merged[merged.length - 1];
    if (prev0 && s.name === 'Unnamed road' && s.distanceM < 80) {
      prev0.distanceM += s.distanceM;
      prev0.freeFlowS += s.freeFlowS;
      prev0.junctions += s.junctions;
      continue;
    }
    const prev = merged[merged.length - 1];
    if (prev && prev.name === s.name) {
      prev.distanceM += s.distanceM;
      prev.freeFlowS += s.freeFlowS;
      prev.junctions += s.junctions;
    } else merged.push({ ...s });
  }
  return merged;
}

/** Up to `n` checkpoints at the start of the longest named segments, in route order. */
function checkpointsOf(segs: ReturnType<typeof segmentsOf>, n: number) {
  return segs
    .slice(1)
    .filter((s) => s.name !== 'Unnamed road' && s.startM > 300)
    .sort((a, b) => b.distanceM - a.distanceM)
    .filter((s, i, all) => all.findIndex((x) => x.name === s.name) === i)
    .slice(0, n)
    .sort((a, b) => a.startM - b.startM)
    .map((s) => ({
      name: `Junction onto ${s.name}`,
      road: s.name,
      distanceFromStartM: s.startM,
      location: s.location,
    }));
}

async function fetchOsrm(spec: RouteSpec): Promise<OsrmRoute[]> {
  const coords = `${spec.origin.join(',')};${spec.destination.join(',')}`;
  const url = `${OSRM}/${coords}?overview=full&geometries=geojson&steps=true&alternatives=true`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const body = (await res.json()) as { code: string; routes: OsrmRoute[] };
  if (body.code !== 'Ok' || !body.routes.length) throw new Error(`OSRM code ${body.code}`);
  return body.routes;
}

function fallbackRoute(spec: RouteSpec): OsrmRoute {
  const steps: OsrmStep[] = spec.fallback.slice(1).map((p, i) => {
    const from = spec.fallback[i]!;
    const d = haversineM(from, p) * 1.25;
    return {
      distance: d,
      duration: d / (28 / 3.6),
      name: `Arterial road ${i + 1}`,
      maneuver: { location: from, type: 'turn' },
      intersections: Array.from({ length: Math.max(1, Math.round(d / 900)) }, () => ({
        bearings: [0, 90, 180, 270],
      })),
      geometry: { coordinates: [from, p] },
    };
  });
  const distance = steps.reduce((s, x) => s + x.distance, 0);
  return {
    distance,
    duration: steps.reduce((s, x) => s + x.duration, 0),
    geometry: { coordinates: spec.fallback },
    legs: [{ steps }],
  };
}

async function build(spec: RouteSpec) {
  let source = 'OSRM demo server, © OpenStreetMap contributors (ODbL)';
  let routes: OsrmRoute[];
  try {
    routes = await fetchOsrm(spec);
  } catch (e) {
    console.warn(`  ${spec.id}: ${(e as Error).message}; writing hand-picked fallback`);
    routes = [fallbackRoute(spec)];
    source = 'Hand-picked waypoints (fallback, approximate)';
  }
  const corridor = routes[0]!;
  // The "normal" route is the router's alternative when it has one (what a driver without a
  // cleared corridor might take); otherwise the same road under normal traffic.
  const normal = routes[1] ?? corridor;
  const segments = segmentsOf(corridor);
  const checkpoints = checkpointsOf(segments, 5);
  const fc = {
    type: 'FeatureCollection',
    properties: { id: spec.id, source, fetchedAt: new Date().toISOString().slice(0, 10) },
    features: [
      {
        type: 'Feature',
        properties: {
          role: 'corridor',
          distanceM: Math.round(corridor.distance),
          freeFlowS: Math.round(corridor.duration),
          segments,
        },
        geometry: { type: 'LineString', coordinates: round(corridor.geometry.coordinates) },
      },
      {
        type: 'Feature',
        properties: {
          role: 'normal',
          distanceM: Math.round(normal.distance),
          freeFlowS: Math.round(normal.duration),
          segments: segmentsOf(normal),
          sameAsCorridor: normal === corridor,
        },
        geometry: { type: 'LineString', coordinates: round(normal.geometry.coordinates) },
      },
      ...checkpoints.map((c, i) => ({
        type: 'Feature',
        properties: {
          role: 'checkpoint',
          id: `J${i + 1}`,
          name: c.name,
          road: c.road,
          distanceFromStartM: c.distanceFromStartM,
        },
        geometry: { type: 'Point', coordinates: c.location },
      })),
      {
        type: 'Feature',
        properties: { role: 'origin' },
        geometry: { type: 'Point', coordinates: spec.origin },
      },
      {
        type: 'Feature',
        properties: { role: 'destination' },
        geometry: { type: 'Point', coordinates: spec.destination },
      },
    ],
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${spec.id}.geojson`), JSON.stringify(fc) + '\n');
  console.log(
    `  ${spec.id}: ${(corridor.distance / 1000).toFixed(1)} km, ${segments.length} segments, ${checkpoints.length} checkpoints, normal route ${normal === corridor ? 'same road' : 'alternative'} (${source.split(',')[0]})`,
  );
}

const only = process.argv.slice(2);
const specs = only.length ? SPECS.filter((s) => only.includes(s.id)) : SPECS;
console.log(`Fetching ${specs.length} route(s) → ${OUT}`);
for (const [i, s] of specs.entries()) {
  if (i) await new Promise((r) => setTimeout(r, 1100)); // stay under 1 request / second
  await build(s);
}
