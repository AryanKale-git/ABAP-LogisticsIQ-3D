import { Axle } from './Wheels';

const DARK = '#2a2e35';
const GUARD = '#9aa1ab';

interface Props {
  L: number;
  W: number;
  deckY: number;
  /** World X of the axle-group centre. */
  axleGroupX: number;
  axles?: number;
  /** Semitrailers get landing gear near the front. */
  landingGear?: boolean;
  wheelRadius?: number;
  /** Start of the chassis rails (world X); defaults to the front wall. */
  fromX?: number;
}

/** Trailer / truck chassis: rails, axle group, landing gear and side under-run guards. */
export function Chassis({
  L,
  W,
  deckY,
  axleGroupX,
  axles = 3,
  landingGear = false,
  wheelRadius = 0.5,
  fromX = 0,
}: Props) {
  const spacing = 1.31;
  const first = axleGroupX - ((axles - 1) * spacing) / 2;
  const railY = deckY - 0.28;
  const guardFrom = landingGear ? 2.2 : Math.max(fromX + 0.6, 0.6);
  const guardTo = first - wheelRadius - 0.25;
  return (
    <group>
      {[0.5, -0.5].map((z) => (
        <mesh key={z} position={[(fromX + L) / 2, railY, z]} castShadow>
          <boxGeometry args={[L - fromX, 0.3, 0.12]} />
          <meshStandardMaterial color={DARK} roughness={0.6} />
        </mesh>
      ))}
      {Array.from({ length: axles }, (_, i) => (
        <Axle key={i} x={first + i * spacing} trackWidth={W - 0.45} radius={wheelRadius} dual={W > 2} />
      ))}
      {/* Mudguards over the axle group */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[axleGroupX, wheelRadius * 2 + 0.06, s * (W / 2 - 0.15)]}>
          <boxGeometry args={[(axles - 1) * spacing + wheelRadius * 2 + 0.2, 0.04, 0.55]} />
          <meshStandardMaterial color={DARK} roughness={0.8} />
        </mesh>
      ))}
      {/* Side under-run guards */}
      {guardTo > guardFrom &&
        [1, -1].map((s) =>
          [0.62, 0.9].map((y) => (
            <mesh key={`${s}-${y}`} position={[(guardFrom + guardTo) / 2, y, s * (W / 2 - 0.02)]}>
              <boxGeometry args={[guardTo - guardFrom, 0.06, 0.04]} />
              <meshStandardMaterial color={GUARD} metalness={0.5} roughness={0.4} />
            </mesh>
          )),
        )}
      {/* Rear under-run bar */}
      <mesh position={[L + 0.05, 0.55, 0]}>
        <boxGeometry args={[0.1, 0.12, W - 0.2]} />
        <meshStandardMaterial color={GUARD} metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Tail lights */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[L + 0.11, 0.75, s * (W / 2 - 0.25)]}>
          <boxGeometry args={[0.03, 0.12, 0.3]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
        </mesh>
      ))}
      {landingGear &&
        [1, -1].map((s) => (
          <group key={s} position={[1.9, 0, s * (W / 2 - 0.35)]}>
            <mesh position={[0, (deckY - 0.3) / 2 + 0.05, 0]}>
              <boxGeometry args={[0.12, deckY - 0.4, 0.12]} />
              <meshStandardMaterial color={DARK} metalness={0.4} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <boxGeometry args={[0.3, 0.06, 0.3]} />
              <meshStandardMaterial color={DARK} />
            </mesh>
          </group>
        ))}
    </group>
  );
}
