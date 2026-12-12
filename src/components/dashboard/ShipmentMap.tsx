import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useState } from 'react';
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip } from 'react-leaflet';
import { shipments } from '@/data';
import type { Shipment, ShipmentStatus } from '@/types/domain';

const MOVING: ShipmentStatus[] = ['IN_TRANSIT', 'DELAYED', 'EXCURSION'];
const STATUS_COLOR: Partial<Record<ShipmentStatus, string>> = {
  IN_TRANSIT: '#2cc3b5',
  DELAYED: '#f59e0b',
  EXCURSION: '#ef4444',
};
const STATUS_LABEL: Record<ShipmentStatus, string> = {
  PLANNED: 'Planned',
  LOADING: 'Loading',
  IN_TRANSIT: 'In transit',
  DELIVERED: 'Delivered',
  DELAYED: 'Delayed',
  EXCURSION: 'Temperature excursion',
};
const CORRIDOR = '#4ade80';
/** Seconds of wall time for one simulated end-to-end run. */
const LOOP_S = 90;

const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
/** Stable starting progress per shipment so markers are spread along their lanes. */
const startOf = (s: Shipment) => (Number(s.id.replace(/\D/g, '')) * 0.618) % 1;

interface Props {
  tileUrl: string;
  reducedMotion: boolean;
}

/** Simulated live map: moving shipments travel their lanes in a loop; green-corridor runs in green. */
export default function ShipmentMap({ tileUrl, reducedMotion }: Props) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => setT((x) => x + 0.5), 500);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const lanes = useMemo(() => shipments.filter((s) => s.status !== 'DELIVERED'), []);
  return (
    <MapContainer
      center={[22.5, 79]}
      zoom={4.6}
      zoomSnap={0.2}
      scrollWheelZoom={false}
      className="h-full w-full rounded-lg"
      attributionControl
    >
      <TileLayer url={tileUrl} attribution="&copy; OpenStreetMap contributors" />
      {lanes.map((s) => (
        <Polyline
          key={`lane-${s.id}`}
          positions={[s.originLatLng, s.destLatLng]}
          pathOptions={{
            color: s.greenCorridor ? CORRIDOR : '#64748b',
            weight: s.greenCorridor ? 3 : 1.5,
            opacity: s.greenCorridor ? 0.9 : 0.5,
            dashArray: s.greenCorridor ? undefined : '4 6',
          }}
        />
      ))}
      {lanes.map((s) => {
        const moving = MOVING.includes(s.status) || s.greenCorridor;
        const p = moving ? (startOf(s) + t / LOOP_S) % 1 : 0;
        const pos = moving ? lerp(s.originLatLng, s.destLatLng, p) : s.originLatLng;
        const color = s.greenCorridor ? CORRIDOR : (STATUS_COLOR[s.status] ?? '#94a3b8');
        return (
          <CircleMarker
            key={s.id}
            center={pos}
            radius={s.greenCorridor ? 7 : moving ? 5.5 : 4}
            pathOptions={{
              color: s.greenCorridor ? '#ffffff' : color,
              weight: s.greenCorridor ? 2 : 1,
              fillColor: color,
              fillOpacity: moving ? 0.95 : 0.4,
            }}
          >
            <Tooltip>
              <strong>{s.id}</strong> {s.lane}
              <br />
              {STATUS_LABEL[s.status]}
              {s.greenCorridor ? ' · green corridor' : ''} · fill {Math.round(s.fillPct)}%
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
