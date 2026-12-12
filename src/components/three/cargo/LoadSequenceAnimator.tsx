import { Edges } from '@react-three/drei';
import type { Placement, Vehicle } from '@/types/domain';
import { boxCentre } from '../coords';

/** Outline around the box of the current load step, so the loader instruction is easy to follow. */
export function CurrentStepOutline({
  placement,
  vehicle,
}: {
  placement: Placement | undefined;
  vehicle: Vehicle;
}) {
  if (!placement) return null;
  const [x, y, z] = boxCentre(placement, vehicle);
  return (
    <mesh position={[x, y, z]}>
      <boxGeometry args={[placement.l + 0.03, placement.h + 0.03, placement.w + 0.03]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      <Edges color="#fbbf24" lineWidth={2.5} />
    </mesh>
  );
}
