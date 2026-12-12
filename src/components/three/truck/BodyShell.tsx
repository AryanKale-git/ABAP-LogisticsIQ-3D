import { Edges } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Object3D, type InstancedMesh } from 'three';

export const WALL_T = 0.06;

interface ShellProps {
  /** Inner cargo dimensions (m). */
  L: number;
  W: number;
  H: number;
  deckY: number;
  color: string;
  xray: boolean;
  /** Draw the roof (open-top bodies skip it). */
  roof?: boolean;
  roughness?: number;
  /** Rear doors swung open against the sides. */
  openDoors?: boolean;
  /** Extra insulation thickness for reefers (m). */
  thickness?: number;
}

/**
 * Cargo body: floor, front wall, side walls, roof and open rear doors around the inner cargo space.
 * In X-ray mode the walls become 15% opacity with wireframe edges so the cargo shows through.
 */
export function BodyShell({
  L,
  W,
  H,
  deckY,
  color,
  xray,
  roof = true,
  roughness = 0.55,
  openDoors = true,
  thickness = WALL_T,
}: ShellProps) {
  const t = thickness;
  const mat = (
    <meshStandardMaterial
      color={color}
      roughness={roughness}
      transparent={xray}
      opacity={xray ? 0.15 : 1}
      depthWrite={!xray}
      side={2}
    />
  );
  const edge = xray ? <Edges color="#9fb3c8" threshold={15} /> : null;
  const midY = deckY + H / 2;
  return (
    <group>
      {/* Floor (always solid) */}
      <mesh position={[L / 2, deckY - 0.06, 0]} receiveShadow castShadow>
        <boxGeometry args={[L + 2 * t, 0.12, W + 2 * t]} />
        <meshStandardMaterial color="#5b616b" roughness={0.85} />
      </mesh>
      {/* Front wall */}
      <mesh position={[-t / 2, midY, 0]} castShadow={!xray}>
        <boxGeometry args={[t, H, W + 2 * t]} />
        {mat}
        {edge}
      </mesh>
      {/* Side walls */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[L / 2, midY, s * (W / 2 + t / 2)]} castShadow={!xray}>
          <boxGeometry args={[L, H, t]} />
          {mat}
          {edge}
        </mesh>
      ))}
      {roof && (
        <mesh position={[L / 2, deckY + H + t / 2, 0]} castShadow={!xray}>
          <boxGeometry args={[L + 2 * t, t, W + 2 * t]} />
          {mat}
          {edge}
        </mesh>
      )}
      {/* Rear frame and open doors */}
      <mesh position={[L + t / 2, deckY + H + 0.01, 0]}>
        <boxGeometry args={[t * 1.5, 0.1, W + 2 * t]} />
        <meshStandardMaterial color="#8b929c" metalness={0.4} roughness={0.5} />
      </mesh>
      {openDoors &&
        [1, -1].map((s) => (
          <mesh
            key={s}
            position={[L + 0.04, midY, s * (W / 2 + t + W / 4 - 0.02)]}
            rotation-y={0}
            castShadow={!xray}
          >
            <boxGeometry args={[0.05, H, W / 2]} />
            <meshStandardMaterial
              color={color}
              roughness={roughness}
              transparent={xray}
              opacity={xray ? 0.25 : 1}
              depthWrite={!xray}
            />
          </mesh>
        ))}
    </group>
  );
}

interface RibsProps {
  L: number;
  W: number;
  H: number;
  deckY: number;
  spacing: number;
  /** Rib depth out of the wall (m). */
  depth: number;
  /** Rib width along the vehicle (m). */
  width: number;
  color: string;
  visible: boolean;
}

/** Vertical ribs on both side walls (container corrugation or curtain straps), instanced. */
export function SideRibs({ L, W, H, deckY, spacing, depth, width, color, visible }: RibsProps) {
  const ref = useRef<InstancedMesh>(null);
  const positions = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let x = spacing / 2; x < L; x += spacing)
      for (const s of [1, -1]) out.push([x, deckY + H / 2, s * (W / 2 + WALL_T + depth / 2)]);
    return out;
  }, [L, W, H, deckY, spacing, depth]);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    positions.forEach((p, i) => {
      o.position.set(...p);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.count = positions.length;
    m.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, positions.length]} visible={visible} castShadow>
      <boxGeometry args={[width, H * 0.98, depth]} />
      <meshStandardMaterial color={color} roughness={0.6} metalness={0.2} />
    </instancedMesh>
  );
}
