import { Label3D } from '../Label3D';
import { formatTempC } from '@/lib/format';

interface Props {
  W: number;
  H: number;
  deckY: number;
  /** Set-point shown on the small glowing display (°C). */
  setPointC: number;
}

/** Refrigeration unit on the front wall: housing, fan grilles and a glowing set-point display. */
export function ReeferUnit({ W, H, deckY, setPointC }: Props) {
  const unitH = Math.min(1.5, H * 0.6);
  const unitW = Math.min(1.9, W * 0.8);
  const cy = deckY + H - unitH / 2 - 0.05;
  const x = -0.06 - 0.22;
  return (
    <group>
      <mesh position={[x, cy, 0]} castShadow>
        <boxGeometry args={[0.44, unitH, unitW]} />
        <meshStandardMaterial color="#e7eaee" roughness={0.45} />
      </mesh>
      {/* Fan grilles */}
      {[-0.42, 0.42].map((z) => (
        <group key={z} position={[x - 0.225, cy + unitH * 0.15, z * (unitW / 1.9)]}>
          <mesh rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.3, 0.3, 0.02, 24]} />
            <meshStandardMaterial color="#2a2e35" roughness={0.6} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => (
            <mesh key={i} position={[-0.012, (i - 2) * 0.11, 0]}>
              <boxGeometry args={[0.01, 0.02, 0.56]} />
              <meshStandardMaterial color="#6b7280" metalness={0.5} roughness={0.4} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Set-point display */}
      <mesh position={[x - 0.225, cy - unitH * 0.3, 0]}>
        <boxGeometry args={[0.01, 0.16, 0.42]} />
        <meshStandardMaterial color="#03140f" emissive="#10b981" emissiveIntensity={0.35} />
      </mesh>
      <Label3D
        text={formatTempC(setPointC)}
        position={[x - 0.232, cy - unitH * 0.3, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        size={0.085}
        color="#34d399"
        glow
      />
    </group>
  );
}
