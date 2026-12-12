/** GeoJSON shape written by scripts/fetch-route.ts. Coordinates are [lng, lat]. */
export type LngLat = [number, number];

export interface RouteSegment {
  /** Road name from OpenStreetMap. */
  name: string;
  distanceM: number;
  /** Free-flow driving time from the router (s). */
  freeFlowS: number;
  /** Junctions with three or more arms along the segment (likely signals). */
  junctions: number;
  /** Distance from the start of the route to the start of this segment (m). */
  startM: number;
  location: LngLat;
}

interface LineFeature<R extends string> {
  type: 'Feature';
  properties: {
    role: R;
    distanceM: number;
    freeFlowS: number;
    segments: RouteSegment[];
    sameAsCorridor?: boolean;
  };
  geometry: { type: 'LineString'; coordinates: LngLat[] };
}

export interface CheckpointFeature {
  type: 'Feature';
  properties: { role: 'checkpoint'; id: string; name: string; road: string; distanceFromStartM: number };
  geometry: { type: 'Point'; coordinates: LngLat };
}

interface EndpointFeature {
  type: 'Feature';
  properties: { role: 'origin' | 'destination' };
  geometry: { type: 'Point'; coordinates: LngLat };
}

export interface CorridorRoute {
  type: 'FeatureCollection';
  properties: { id: string; source: string; fetchedAt: string };
  features: (LineFeature<'corridor'> | LineFeature<'normal'> | CheckpointFeature | EndpointFeature)[];
}
