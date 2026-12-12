import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import type { CheckpointPass } from '@/engine/corridor/eta';
import type { LngLat } from '@/engine/corridor/types';

interface Props {
  corridor: LngLat[];
  normal: LngLat[];
  normalSameRoad: boolean;
  origin: LngLat;
  destination: LngLat;
  originName: string;
  destinationName: string;
  passes: CheckpointPass[];
  /** Elapsed seconds, to colour passed checkpoints. */
  elapsedS: number;
  ambulance: LngLat | null;
  tileUrl: string;
  label: string;
  summary: string;
}

const ll = ([lng, lat]: LngLat): [number, number] => [lat, lng];

const hospitalIcon = (text: string, kind: 'from' | 'to') =>
  L.divIcon({
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div style="width:26px;height:26px;border-radius:8px;display:grid;place-items:center;font:600 12px Inter,sans-serif;color:#fff;background:${
      kind === 'from' ? '#0f766e' : '#15803d'
    };box-shadow:0 0 0 3px rgba(255,255,255,.85)" aria-label="${text}">H</div>`,
  });

function FitBounds({ points }: { points: LngLat[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) map.fitBounds(L.latLngBounds(points.map(ll)), { padding: [30, 30] });
  }, [map, points]);
  return null;
}

/** Leaflet map: normal route in grey, corridor in green with animated flow, junction checkpoints. */
export default function CorridorMap(p: Props) {
  const corridorLL = useMemo(() => p.corridor.map(ll), [p.corridor]);
  const normalLL = useMemo(() => p.normal.map(ll), [p.normal]);
  const fromIcon = useMemo(() => hospitalIcon(p.originName, 'from'), [p.originName]);
  const toIcon = useMemo(() => hospitalIcon(p.destinationName, 'to'), [p.destinationName]);

  return (
    <div role="region" aria-label={p.label} className="relative h-full w-full overflow-hidden rounded-xl">
      <p className="sr-only">{p.summary}</p>
      <MapContainer
        center={ll(p.origin)}
        zoom={12}
        scrollWheelZoom={false}
        className="h-full w-full"
        attributionControl
      >
        <TileLayer
          url={p.tileUrl}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        <FitBounds points={p.corridor} />
        {!p.normalSameRoad && (
          <Polyline
            positions={normalLL}
            pathOptions={{
              className: 'normal-line',
              weight: 5,
              opacity: 0.8,
              dashArray: '2 8',
              lineCap: 'round',
            }}
          >
            <Tooltip sticky>Normal route (alternative under regular traffic)</Tooltip>
          </Polyline>
        )}
        <Polyline
          positions={corridorLL}
          pathOptions={{ className: 'corridor-line', weight: 8, opacity: 0.85 }}
        >
          <Tooltip sticky>Green corridor</Tooltip>
        </Polyline>
        <Polyline
          positions={corridorLL}
          pathOptions={{ className: 'corridor-flow', weight: 3, opacity: 0.95 }}
          interactive={false}
        />
        {p.passes.map((c) => {
          const passed = p.elapsedS >= c.actualS;
          return (
            <CircleMarker
              key={c.id}
              center={ll(c.location)}
              radius={8}
              pathOptions={{
                color: '#0b0f14',
                weight: 2,
                fillColor: passed ? '#22c55e' : c.signalsHeld ? '#f8fafc' : '#f59e0b',
                fillOpacity: 1,
              }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                <strong>{c.id}</strong> {c.road}
                <br />
                {passed ? 'Passed' : c.signalsHeld ? 'Signals held' : 'Clearing traffic'}
              </Tooltip>
            </CircleMarker>
          );
        })}
        <Marker position={ll(p.origin)} icon={fromIcon} title={p.originName}>
          <Tooltip direction="bottom" offset={[0, 10]} permanent>
            {p.originName}
          </Tooltip>
        </Marker>
        <Marker position={ll(p.destination)} icon={toIcon} title={p.destinationName}>
          <Tooltip direction="bottom" offset={[0, 10]} permanent>
            {p.destinationName}
          </Tooltip>
        </Marker>
        {p.ambulance && (
          <CircleMarker
            center={ll(p.ambulance)}
            radius={9}
            pathOptions={{ color: '#15803d', weight: 4, fillColor: '#ffffff', fillOpacity: 1 }}
          >
            <Tooltip direction="right" offset={[10, 0]} permanent>
              Ambulance
            </Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
