/**
 * Plan overlays: centre-of-gravity marker, kingpin / axle-group load bars, temperature compartment
 * tint and the reefer max-load line. Each is also described in text by the planner's KPI panel, so
 * colour is never the only signal.
 */
import { Line } from '@react-three/drei';
import { tempClasses } from '@/data';
import { axleLoads } from '@/engine/physics/axleLoad';
import type { Cog } from '@/engine/physics/cog';
import { formatKg } from '@/lib/format';
import type { Compartment, TempClassId, Vehicle } from '@/types/domain';
import { deckHeight, toWorld } from '../coords';
import { Label3D } from '../Label3D';

export function CogMarker({ cog, vehicle }: { cog: Cog; vehicle: Vehicle }) {
  if (cog.totalKg <= 0) return null;
  const deckY = deckHeight(vehicle);
  const [x, y, z] = toWorld(cog.x, cog.y, cog.z, vehicle);
  const top = deckY + vehicle.innerHeightM + 0.6;
  return (
    <group>
      <Line
        points={[
          [x, deckY, z],
          [x, top, z],
        ]}
        color="#38bdf8"
        lineWidth={2}
        dashed
        dashSize={0.12}
        gapSize={0.08}
      />
      <mesh position={[x, y, z]}>
        <sphereGeometry args={[0.12, 20, 20]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[x, deckY + 0.01, z]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.18, 0.26, 32]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>
      <Label3D
        text={`COG ${cog.x.toFixed(2)} m`}
        position={[x, top + 0.2, z]}
        size={0.18}
        color="#7dd3fc"
        background="rgba(11,15,20,0.8)"
        billboard
      />
    </group>
  );
}

const statusColour = (ratio: number) => (ratio > 1 ? '#ef4444' : ratio > 0.9 ? '#f59e0b' : '#22d3ee');

export function AxleLoadBars({ cog, vehicle }: { cog: Cog; vehicle: Vehicle }) {
  const { kingpinPosM: k, axleGroupPosM: a, maxKingpinKg, maxAxleGroupKg } = vehicle;
  if (k === undefined || a === undefined || cog.totalKg <= 0) return null;
  const loads = axleLoads(cog.totalKg, cog.x, k, a);
  const z = vehicle.innerWidthM / 2 + 0.9;
  const bars = [
    { x: k, kg: loads.kingpinKg, max: maxKingpinKg, label: k >= 0 ? 'Kingpin' : 'Front axle' },
    { x: a, kg: loads.axleGroupKg, max: maxAxleGroupKg, label: 'Axle group' },
  ];
  return (
    <group>
      {bars.map((b) => {
        const ratio = b.max ? Math.max(0, b.kg) / b.max : 0;
        const h = Math.max(0.05, Math.min(1.3, ratio) * 2);
        const c = statusColour(ratio);
        return (
          <group key={b.label} position={[b.x, 0, z]}>
            {/* Limit frame */}
            <mesh position={[0, 1, 0]}>
              <boxGeometry args={[0.32, 2, 0.32]} />
              <meshBasicMaterial color="#64748b" transparent opacity={0.12} depthWrite={false} />
            </mesh>
            <mesh position={[0, h / 2, 0]}>
              <boxGeometry args={[0.26, h, 0.26]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} />
            </mesh>
            <Label3D
              text={`${b.label}: ${formatKg(b.kg)}${b.max ? ` / ${formatKg(b.max)}` : ''}${ratio > 1 ? ' OVER' : ''}`}
              position={[0, 2.35, 0]}
              size={0.16}
              color={ratio > 1 ? '#fca5a5' : '#e2e8f0'}
              background="rgba(11,15,20,0.8)"
              billboard
            />
          </group>
        );
      })}
    </group>
  );
}

export function TempZones({
  vehicle,
  compartments,
  tempClass,
}: {
  vehicle: Vehicle;
  compartments?: Compartment[];
  tempClass?: TempClassId;
}) {
  const deckY = deckHeight(vehicle);
  const zones = compartments?.length
    ? compartments
    : tempClass && vehicle.reefer
      ? [{ id: 'ALL', fromM: 0, toM: vehicle.innerLengthM, tempClass }]
      : [];
  return (
    <group>
      {zones.map((c) => {
        const colour = tempClasses.find((t) => t.id === c.tempClass)?.colorHex ?? '#94a3b8';
        return (
          <mesh key={c.id} position={[(c.fromM + c.toM) / 2, deckY + vehicle.innerHeightM / 2, 0]}>
            <boxGeometry
              args={[c.toM - c.fromM - 0.04, vehicle.innerHeightM - 0.02, vehicle.innerWidthM - 0.02]}
            />
            <meshBasicMaterial color={colour} transparent opacity={0.07} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
}

export function MaxLoadLine({ vehicle }: { vehicle: Vehicle }) {
  const r = vehicle.reefer;
  if (!r) return null;
  const deckY = deckHeight(vehicle);
  const y = deckY + vehicle.innerHeightM - r.topClearanceM;
  const L = vehicle.innerLengthM;
  const hw = vehicle.innerWidthM / 2;
  const pts: [number, number, number][] = [
    [0, y, -hw],
    [L, y, -hw],
    [L, y, hw],
    [0, y, hw],
    [0, y, -hw],
  ];
  return (
    <group>
      <Line points={pts} color="#ef4444" lineWidth={2.5} dashed dashSize={0.25} gapSize={0.12} />
      <Label3D
        text="Max load line"
        position={[L * 0.15, y + 0.18, hw + 0.05]}
        size={0.14}
        color="#fca5a5"
        background="rgba(11,15,20,0.75)"
        billboard
      />
    </group>
  );
}
