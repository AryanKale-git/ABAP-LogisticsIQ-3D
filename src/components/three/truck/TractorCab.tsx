import { RoundedBox } from '@react-three/drei';
import { Quaternion, Vector3 } from 'three';
import { Axle } from './Wheels';

/** Pale, clear glass so the steering wheel and driver are visible. */
const GLASS_MAT = {
  color: '#f4f9ff',
  emissive: '#dceaf6',
  emissiveIntensity: 0.12,
  transparent: true,
  opacity: 0.36,
  roughness: 0.05,
  metalness: 0.1,
  depthWrite: false,
} as const;
const SKIN = '#c08a62';
const SHIRT = '#4f6b8a';
const SEAT = '#33373e';
const DARK = '#2a2e35';
const CHROME = '#c9ced6';

interface Props {
  /** Cab colour; orange by default (#F26B1D). */
  color: string;
  /** World X of the cab's rear face. */
  rearX: number;
  /** Width of the cab (m). */
  width?: number;
  /** Cab body height above the chassis (m). */
  height?: number;
  /** Semi-tractor (with fifth wheel and 3 axles) or rigid-truck cab (front axle only). */
  variant: 'tractor' | 'rigid';
  /** Front axle position for rigid trucks (world X). */
  frontAxleX?: number;
  /** Fifth-wheel / drive-axle position for tractors (world X). */
  fifthWheelX?: number;
}

/**
 * Cab-over-engine cab with a European look: rounded orange body, tinted windscreen and side windows,
 * horizontal grille slats, headlights, mirrors, roof visor, steps, dark bumper. The tractor variant
 * adds chassis rails, a fuel tank, a fifth wheel and 3 axles (1 steer + 2 drive).
 */
export function TractorCab({
  color,
  rearX,
  width = 2.45,
  height = 2.75,
  variant,
  frontAxleX,
  fifthWheelX = 0.6,
}: Props) {
  const depth = variant === 'tractor' ? 2.25 : 1.9;
  const cabBottom = variant === 'tractor' ? 1.05 : 0.95;
  const frontX = rearX - depth;
  const cx = rearX - depth / 2;
  const lowerH = height * 0.5;
  const beltY = cabBottom + lowerH;
  const roofH = 0.32;
  const roofY = cabBottom + height - roofH;
  const glassH = roofY - beltY;
  const doorRearX = frontX + Math.min(1.25, depth - 0.45);
  const w = variant === 'tractor' ? width : Math.min(width, 2.3);
  const steerX = variant === 'tractor' ? frontX + 1.15 : (frontAxleX ?? frontX + 0.95);

  return (
    <group>
      {/* Lower cab body up to the window line */}
      <RoundedBox
        args={[depth, lowerH, w]}
        radius={0.14}
        smoothness={4}
        position={[cx, cabBottom + lowerH / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.15} />
      </RoundedBox>
      {/* Roof */}
      <RoundedBox args={[depth, roofH, w]} radius={0.12} smoothness={4} position={[cx, roofY + roofH / 2, 0]} castShadow>
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.15} />
      </RoundedBox>
      {/* Rear wall of the cab and the solid sleeper panels behind the doors */}
      <mesh position={[rearX - 0.05, beltY + glassH / 2, 0]} castShadow>
        <boxGeometry args={[0.1, glassH, w - 0.02]} />
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.15} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={`panel${s}`} position={[(doorRearX + rearX) / 2, beltY + glassH / 2, s * (w / 2 - 0.03)]} castShadow>
          <boxGeometry args={[rearX - doorRearX, glassH, 0.06]} />
          <meshStandardMaterial color={color} roughness={0.45} metalness={0.15} />
        </mesh>
      ))}
      {/* A-pillars (windscreen corners) and B-pillars (rear edge of the doors) */}
      {[1, -1].map((s) =>
        [frontX + 0.05, doorRearX].map((x) => (
          <mesh key={`pillar${s}${x}`} position={[x, beltY + glassH / 2, s * (w / 2 - 0.05)]} castShadow>
            <boxGeometry args={[0.1, glassH, 0.1]} />
            <meshStandardMaterial color={color} roughness={0.45} metalness={0.15} />
          </mesh>
        )),
      )}
      {/* Light, see-through windscreen and door windows */}
      <mesh position={[frontX + 0.03, beltY + glassH / 2, 0]} renderOrder={2}>
        <boxGeometry args={[0.02, glassH, w - 0.18]} />
        <meshStandardMaterial {...GLASS_MAT} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={`win${s}`} position={[(frontX + 0.1 + doorRearX) / 2, beltY + glassH / 2, s * (w / 2 - 0.03)]} renderOrder={2}>
          <boxGeometry args={[doorRearX - frontX - 0.15, glassH, 0.02]} />
          <meshStandardMaterial {...GLASS_MAT} />
        </mesh>
      ))}
      {/* Wipers */}
      {[0.35, -0.35].map((z) => (
        <mesh key={`wiper${z}`} position={[frontX + 0.01, beltY + 0.12, z * w]} rotation-x={0.35}>
          <boxGeometry args={[0.02, 0.03, 0.62]} />
          <meshStandardMaterial color={DARK} roughness={0.6} />
        </mesh>
      ))}
      {/* Sun visor strip above the windscreen */}
      <mesh position={[frontX - 0.04, roofY + 0.02, 0]} rotation-z={-0.35}>
        <boxGeometry args={[0.06, 0.22, w - 0.1]} />
        <meshStandardMaterial color={DARK} roughness={0.6} />
      </mesh>
      <CabInterior frontX={frontX} beltY={beltY} w={w} depth={depth} />

      {/* Grille slats */}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[frontX - 0.01, cabBottom + 0.55 + i * 0.14, 0]}>
          <boxGeometry args={[0.03, 0.06, w * 0.55]} />
          <meshStandardMaterial color={DARK} roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      {/* Headlights */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[frontX - 0.02, cabBottom + 0.35, s * (w / 2 - 0.32)]}>
          <boxGeometry args={[0.04, 0.16, 0.42]} />
          <meshStandardMaterial color="#f8fafc" emissive="#fff7d6" emissiveIntensity={0.9} />
        </mesh>
      ))}
      {/* Bumper */}
      <mesh position={[frontX + 0.05, cabBottom + 0.05, 0]} castShadow>
        <boxGeometry args={[0.28, 0.38, w + 0.04]} />
        <meshStandardMaterial color={DARK} roughness={0.7} />
      </mesh>
      {/* Mirrors */}
      {[1, -1].map((s) => (
        <group key={s} position={[frontX + 0.2, cabBottom + height * 0.62, s * (w / 2 + 0.22)]}>
          <mesh>
            <boxGeometry args={[0.06, 0.42, 0.18]} />
            <meshStandardMaterial color={DARK} roughness={0.5} />
          </mesh>
          <mesh position={[0.06, 0.25, -s * 0.12]} rotation-x={s * 0.6}>
            <cylinderGeometry args={[0.012, 0.012, 0.32, 6]} />
            <meshStandardMaterial color={CHROME} metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {/* Steps */}
      {[1, -1].map((s) =>
        [0.35, 0.7].map((y) => (
          <mesh key={`${s}-${y}`} position={[frontX + 0.55, y, s * (w / 2 - 0.08)]}>
            <boxGeometry args={[0.5, 0.05, 0.22]} />
            <meshStandardMaterial color={DARK} metalness={0.4} roughness={0.5} />
          </mesh>
        )),
      )}
      {/* Steer axle */}
      <Axle x={steerX} trackWidth={w - 0.35} radius={0.5} />

      {variant === 'tractor' && (
        <group>
          {/* Chassis rails from the cab to behind the fifth wheel */}
          {[0.45, -0.45].map((z) => (
            <mesh key={z} position={[(frontX + fifthWheelX + 1.2) / 2, 0.95, z]} castShadow>
              <boxGeometry args={[fifthWheelX + 1.2 - frontX, 0.28, 0.1]} />
              <meshStandardMaterial color={DARK} roughness={0.6} />
            </mesh>
          ))}
          {/* Fifth wheel */}
          <mesh position={[fifthWheelX, 1.15, 0]}>
            <cylinderGeometry args={[0.45, 0.45, 0.08, 20]} />
            <meshStandardMaterial color="#3b4048" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Fuel tank */}
          <mesh position={[rearX + 0.6, 0.72, w / 2 - 0.3]} rotation-x={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.3, 0.3, 0.6, 20]} />
            <meshStandardMaterial color={CHROME} metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Two drive axles under the fifth wheel */}
          <Axle x={fifthWheelX - 0.68} trackWidth={w - 0.55} dual />
          <Axle x={fifthWheelX + 0.68} trackWidth={w - 0.55} dual />
        </group>
      )}
    </group>
  );
}

const UP = new Vector3(0, 1, 0);

/** A cylinder from point a to point b (arms, steering column). */
function Limb({ a, b, r, color }: { a: [number, number, number]; b: [number, number, number]; r: number; color: string }) {
  const va = new Vector3(...a);
  const dir = new Vector3(...b).sub(va);
  const len = dir.length();
  const q = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  const mid = va.add(dir.multiplyScalar(0.5));
  return (
    <mesh position={mid} quaternion={q} castShadow>
      <cylinderGeometry args={[r, r, len, 10]} />
      <meshStandardMaterial color={color} roughness={0.7} />
    </mesh>
  );
}

/**
 * Dashboard, two seats, steering wheel and a simple seated driver. The vehicle faces -x, so the driver's
 * right-hand side (Indian right-hand drive) is -z.
 */
function CabInterior({ frontX, beltY, w, depth }: { frontX: number; beltY: number; w: number; depth: number }) {
  const dz = -w * 0.25;
  const seatY = beltY - 0.35;
  const seatX = frontX + Math.min(1.15, depth - 0.6);
  const torsoX = seatX - 0.08;
  const shoulderY = seatY + 0.64;
  const wheelX = frontX + 0.52;
  const wheelY = beltY + 0.2;
  const tilt = 0.6;
  return (
    <group>
      {/* Dashboard */}
      <mesh position={[frontX + 0.28, beltY + 0.04, 0]}>
        <boxGeometry args={[0.4, 0.16, w - 0.2]} />
        <meshStandardMaterial color={DARK} roughness={0.8} />
      </mesh>
      {/* Seats: cushion + backrest, driver (-z) and passenger (+z) */}
      {[dz, -dz].map((z) => (
        <group key={z}>
          <mesh position={[seatX, seatY - 0.06, z]}>
            <boxGeometry args={[0.5, 0.12, 0.52]} />
            <meshStandardMaterial color={SEAT} roughness={0.9} />
          </mesh>
          <mesh position={[seatX + 0.27, seatY + 0.42, z]} rotation-z={-0.12}>
            <boxGeometry args={[0.12, 0.86, 0.52]} />
            <meshStandardMaterial color={SEAT} roughness={0.9} />
          </mesh>
          <mesh position={[seatX + 0.3, seatY + 0.95, z]}>
            <boxGeometry args={[0.1, 0.2, 0.3]} />
            <meshStandardMaterial color={SEAT} roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* Steering column and wheel, tilted toward the driver */}
      <Limb a={[frontX + 0.3, beltY + 0.02, dz]} b={[wheelX, wheelY, dz]} r={0.035} color={DARK} />
      <group position={[wheelX, wheelY, dz]} rotation-z={tilt}>
        <mesh rotation-y={Math.PI / 2}>
          <torusGeometry args={[0.2, 0.025, 10, 28]} />
          <meshStandardMaterial color="#1c1f24" roughness={0.6} />
        </mesh>
        {[0, Math.PI / 2, -Math.PI / 2].map((a) => (
          <mesh key={a} rotation-x={a}>
            <boxGeometry args={[0.02, 0.2, 0.025]} />
            <meshStandardMaterial color="#1c1f24" roughness={0.6} />
          </mesh>
        ))}
      </group>
      {/* Driver: torso, neck, head with hair, arms reaching to the wheel */}
      <mesh position={[torsoX, seatY + 0.32, dz]} rotation-z={-0.1} castShadow>
        <capsuleGeometry args={[0.17, 0.32, 6, 12]} />
        <meshStandardMaterial color={SHIRT} roughness={0.85} />
      </mesh>
      <mesh position={[torsoX - 0.02, shoulderY + 0.06, dz]}>
        <cylinderGeometry args={[0.05, 0.05, 0.1, 10]} />
        <meshStandardMaterial color={SKIN} roughness={0.8} />
      </mesh>
      <mesh position={[torsoX - 0.03, shoulderY + 0.22, dz]} castShadow>
        <sphereGeometry args={[0.12, 20, 16]} />
        <meshStandardMaterial color={SKIN} roughness={0.8} />
      </mesh>
      <mesh position={[torsoX + 0.0, shoulderY + 0.27, dz]} scale={[1, 0.7, 1]}>
        <sphereGeometry args={[0.125, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#2a211b" roughness={0.9} />
      </mesh>
      {[1, -1].map((s) => {
        const shoulder: [number, number, number] = [torsoX, shoulderY - 0.04, dz + s * 0.2];
        const elbow: [number, number, number] = [torsoX - 0.3, shoulderY - 0.28, dz + s * 0.22];
        const hand: [number, number, number] = [wheelX + 0.04, wheelY + 0.08, dz + s * 0.17];
        return (
          <group key={s}>
            <Limb a={shoulder} b={elbow} r={0.055} color={SHIRT} />
            <Limb a={elbow} b={hand} r={0.045} color={SKIN} />
          </group>
        );
      })}
    </group>
  );
}
