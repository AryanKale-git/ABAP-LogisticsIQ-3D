import { useFrame } from '@react-three/fiber';
import { useContext, useRef } from 'react';
import type { Group } from 'three';

import { WheelTravelContext } from './wheelTravel';

const TYRE = '#1b1d21';
const RIM = '#c9ced6';
const HUB = '#7c838d';

interface WheelProps {
  radius?: number;
  width?: number;
}

/** One tyre with a silver rim. Axis along Z (across the vehicle). */
export function Wheel({ radius = 0.5, width = 0.3 }: WheelProps) {
  return (
    <group rotation-x={Math.PI / 2}>
      <mesh castShadow>
        <cylinderGeometry args={[radius, radius, width, 28]} />
        <meshStandardMaterial color={TYRE} roughness={0.9} />
      </mesh>
      {[1, -1].map((side) => (
        <group key={side} position={[0, (side * width) / 2 + side * 0.002, 0]}>
          <mesh>
            <cylinderGeometry args={[radius * 0.62, radius * 0.62, 0.02, 24]} />
            <meshStandardMaterial color={RIM} metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, side * 0.012, 0]}>
            <cylinderGeometry args={[radius * 0.2, radius * 0.2, 0.02, 12]} />
            <meshStandardMaterial color={HUB} metalness={0.7} roughness={0.35} />
          </mesh>
          {/* Wheel nuts */}
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * radius * 0.3, side * 0.02, Math.sin(a) * radius * 0.3]}>
                <cylinderGeometry args={[0.018, 0.018, 0.02, 6]} />
                <meshStandardMaterial color={HUB} metalness={0.8} roughness={0.3} />
              </mesh>
            );
          })}
        </group>
      ))}
    </group>
  );
}

interface AxleProps {
  x: number;
  trackWidth: number;
  radius?: number;
  dual?: boolean;
}

/** An axle with wheels on both sides (dual tyres optional), spinning with vehicle travel. */
export function Axle({ x, trackWidth, radius = 0.5, dual = false }: AxleProps) {
  const travel = useContext(WheelTravelContext);
  const spin = useRef<Group>(null);
  useFrame(() => {
    if (spin.current && travel) spin.current.rotation.z = -(travel.current ?? 0) / radius;
  });
  const half = trackWidth / 2;
  const offsets = dual ? [half - 0.17, half + 0.17] : [half];
  return (
    <group position={[x, radius, 0]}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.06, 0.06, trackWidth, 8]} />
        <meshStandardMaterial color="#2a2e35" metalness={0.5} roughness={0.6} />
      </mesh>
      <group ref={spin}>
        {offsets.flatMap((o) =>
          [1, -1].map((side) => (
            <group key={`${o}-${side}`} position={[0, 0, side * o]}>
              <Wheel radius={radius} width={dual ? 0.3 : 0.32} />
            </group>
          )),
        )}
      </group>
    </group>
  );
}
