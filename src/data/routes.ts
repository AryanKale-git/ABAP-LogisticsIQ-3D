/**
 * Pre-computed green-corridor routes (GeoJSON written by `npm run fetch-routes`).
 * Loaded lazily, one file per scenario, so they stay out of the main bundle.
 */
import type { CorridorRoute } from '@/engine/corridor/types';

const files = import.meta.glob<string>('./routes/*.geojson', { query: '?raw', import: 'default' });

export async function loadRoute(routeFile: string): Promise<CorridorRoute> {
  const load = files[`./routes/${routeFile}`];
  if (!load) throw new Error(`Route ${routeFile} not found in src/data/routes/`);
  return JSON.parse(await load()) as CorridorRoute;
}
