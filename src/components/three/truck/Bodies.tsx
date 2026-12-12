/**
 * Cargo bodies for every vehicle model. Each takes the inner cargo dimensions; the shell is built
 * around them so packed boxes always sit exactly inside.
 */
import { tempClasses } from '@/data';
import { formatTempRange } from '@/lib/format';
import type { Compartment } from '@/types/domain';
import { BodyShell, SideRibs, WALL_T } from './BodyShell';
import { ReeferUnit } from './ReeferUnit';
import { Label3D } from '../Label3D';

export interface BodyProps {
  L: number;
  W: number;
  H: number;
  deckY: number;
  xray: boolean;
}

/** White curtain walls with subtle vertical strap lines. */
export function CurtainsideTrailer(p: BodyProps) {
  return (
    <group>
      <BodyShell {...p} color="#f4f6f8" roughness={0.75} />
      <SideRibs {...p} spacing={0.62} depth={0.012} width={0.04} color="#d6dbe1" visible={!p.xray} />
      {/* Top rail */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[p.L / 2, p.deckY + p.H - 0.05, s * (p.W / 2 + WALL_T + 0.02)]}>
          <boxGeometry args={[p.L, 0.1, 0.03]} />
          <meshStandardMaterial color="#9aa1ab" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/** Insulated white box with the refrigeration unit on the front wall. */
export function ReeferTrailer({ setPointC, ...p }: BodyProps & { setPointC: number }) {
  return (
    <group>
      <BodyShell {...p} color="#fbfcfd" roughness={0.35} thickness={0.09} />
      <ReeferUnit W={p.W} H={p.H} deckY={p.deckY} setPointC={setPointC} />
    </group>
  );
}

/** Reefer with movable bulkheads; each compartment shows its temperature label. */
export function MultiTempTrailer({ compartments, ...p }: BodyProps & { compartments: Compartment[] }) {
  const first = compartments[0];
  const setPoint = first ? (tempClasses.find((t) => t.id === first.tempClass)?.maxC ?? -18) : -18;
  return (
    <group>
      <ReeferTrailer {...p} setPointC={setPoint} />
      {compartments.slice(1).map((c) => (
        <mesh key={c.id} position={[c.fromM, p.deckY + p.H / 2, 0]}>
          <boxGeometry args={[0.05, p.H, p.W]} />
          <meshStandardMaterial
            color="#cbd5e1"
            transparent
            opacity={p.xray ? 0.35 : 0.9}
            depthWrite={!p.xray}
          />
        </mesh>
      ))}
      {compartments.map((c) => {
        const t = tempClasses.find((x) => x.id === c.tempClass);
        return (
          <Label3D
            key={c.id}
            text={`${c.id} · ${t?.label ?? c.tempClass} ${t ? formatTempRange(t.minC, t.maxC) : ''}`}
            position={[(c.fromM + c.toM) / 2, p.deckY + p.H + 0.35, 0]}
            size={0.2}
            color={t?.colorHex ?? '#e2e8f0'}
            background="rgba(11,15,20,0.75)"
            billboard
          />
        );
      })}
    </group>
  );
}

/** Corrugated steel container (20 ft, 40 ft, 40 ft HC). */
export function Container({ color = '#3f6f8f', ...p }: BodyProps & { color?: string }) {
  return (
    <group>
      <BodyShell {...p} color={color} roughness={0.6} />
      <SideRibs {...p} spacing={0.28} depth={0.035} width={0.12} color={color} visible={!p.xray} />
      {/* Corner castings */}
      {[0, p.L].flatMap((x) =>
        [1, -1].flatMap((s) =>
          [p.deckY - 0.05, p.deckY + p.H].map((y) => (
            <mesh key={`${x}-${s}-${y}`} position={[x, y, s * (p.W / 2 + WALL_T)]}>
              <boxGeometry args={[0.18, 0.14, 0.16]} />
              <meshStandardMaterial color="#2a2e35" metalness={0.4} roughness={0.5} />
            </mesh>
          )),
        ),
      )}
    </group>
  );
}

/** Indian 32 ft / 24 ft / 19 ft rigid truck body: a closed box on the truck chassis. */
export function RigidTruckBody(p: BodyProps & { color?: string }) {
  return (
    <group>
      <BodyShell {...p} color={p.color ?? '#e5e7eb'} roughness={0.6} />
      <SideRibs {...p} spacing={0.9} depth={0.03} width={0.06} color="#9aa1ab" visible={!p.xray} />
    </group>
  );
}

export const IndianTruck32ft = RigidTruckBody;
export const LightTruck19ft = RigidTruckBody;

/** Light commercial van: one body with a sloped nose in the cab colour. */
export function Van({ cabColor, ...p }: BodyProps & { cabColor: string }) {
  const noseL = 1.3;
  return (
    <group>
      <BodyShell {...p} color="#f1f5f9" roughness={0.4} openDoors />
      <mesh position={[-noseL / 2 - WALL_T, p.deckY + p.H * 0.42, 0]} castShadow>
        <boxGeometry args={[noseL, p.H * 0.84, p.W + 2 * WALL_T]} />
        <meshStandardMaterial color={cabColor} roughness={0.45} />
      </mesh>
      <mesh position={[-noseL * 0.45, p.deckY + p.H * 0.75, 0]} rotation-z={0.55}>
        <boxGeometry args={[0.02, 0.8, p.W - 0.1]} />
        <meshStandardMaterial color="#0f1720" roughness={0.1} metalness={0.6} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[-noseL - WALL_T - 0.01, p.deckY + 0.15, s * (p.W / 2 - 0.25)]}>
          <boxGeometry args={[0.03, 0.12, 0.3]} />
          <meshStandardMaterial color="#f8fafc" emissive="#fff7d6" emissiveIntensity={0.9} />
        </mesh>
      ))}
    </group>
  );
}
