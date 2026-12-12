import type { ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import { BAYS, LEVELS, RACKS, type BinAddress } from '@/engine/inventory/bins';
import { CameraRig } from '../CameraRig';
import { Label3D } from '../Label3D';
import { Lighting } from '../Lighting';
import { Scene } from '../Scene';

/** Rack geometry (metres). Racks stand in back-to-back pairs with a 3.2 m aisle between pairs. */
const BAY_W = 1.4;
const DEPTH = 1.1;
const LEVEL_H = 1.5;
const AISLE = 3.2;
const LENGTH = BAYS * BAY_W;
const PAIR_PITCH = 2 * DEPTH + AISLE;
const DEPTH_TOTAL = (RACKS / 2) * PAIR_PITCH - AISLE;

/** Packing coordinates → scene: x along the rack, y up, z across aisles; centred on the origin. */
function rackZ(rack: number) {
  return Math.floor(rack / 2) * PAIR_PITCH + (rack % 2) * DEPTH + DEPTH / 2 - DEPTH_TOTAL / 2;
}
function binCentre(b: BinAddress, h: number): [number, number, number] {
  return [b.bay * BAY_W + BAY_W / 2 - LENGTH / 2, b.level * LEVEL_H + 0.08 + h / 2, rackZ(b.rack)];
}

export interface TwinCell extends BinAddress {
  color: string;
  filled: boolean;
}

interface Props {
  cells: TwinCell[];
  selected: string | null;
  onSelect: (code: string | null) => void;
  dark: boolean;
  label: string;
  summary: string;
}

const tmp = new Object3D();
const tmpColor = new Color();
const LOAD_H = 1.05;

function Bins({ cells, onSelect }: Pick<Props, 'cells' | 'onSelect'>) {
  const ref = useRef<InstancedMesh>(null);
  const [hover, setHover] = useState<number | null>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    cells.forEach((c, i) => {
      const h = c.filled ? LOAD_H : 0.06;
      tmp.position.set(...binCentre(c, h));
      tmp.scale.set(BAY_W * 0.84, h, DEPTH * 0.86);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      tmpColor.set(c.color);
      if (i === hover) tmpColor.offsetHSL(0, 0, 0.12);
      m.setColorAt(i, tmpColor);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [cells, hover]);

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    e.stopPropagation();
    return e.instanceId ?? null;
  };
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, cells.length]}
      castShadow
      receiveShadow
      onClick={(e) => {
        const i = pick(e);
        if (i !== null) onSelect(cells[i]!.code);
      }}
      onPointerMove={(e) => {
        const i = pick(e);
        setHover(i);
        document.body.style.cursor = i !== null && cells[i]!.filled ? 'pointer' : 'default';
      }}
      onPointerOut={() => {
        setHover(null);
        document.body.style.cursor = 'default';
      }}
    >
      <boxGeometry />
      <meshStandardMaterial color="#ffffff" roughness={0.7} />
    </instancedMesh>
  );
}

/** Uprights and beams for every rack, as two instanced meshes. */
function Racking({ dark }: { dark: boolean }) {
  const posts = useRef<InstancedMesh>(null);
  const beams = useRef<InstancedMesh>(null);
  const nPosts = RACKS * (BAYS + 1) * 2;
  const nBeams = RACKS * LEVELS * 2;
  useLayoutEffect(() => {
    const height = LEVELS * LEVEL_H;
    let i = 0;
    for (let r = 0; r < RACKS; r++)
      for (let b = 0; b <= BAYS; b++)
        for (const side of [-1, 1]) {
          tmp.position.set(b * BAY_W - LENGTH / 2, height / 2, rackZ(r) + (side * DEPTH) / 2);
          tmp.scale.set(0.07, height, 0.07);
          tmp.updateMatrix();
          posts.current?.setMatrixAt(i++, tmp.matrix);
        }
    i = 0;
    for (let r = 0; r < RACKS; r++)
      for (let l = 0; l < LEVELS; l++)
        for (const side of [-1, 1]) {
          tmp.position.set(0, l * LEVEL_H + 0.04, rackZ(r) + (side * DEPTH) / 2);
          tmp.scale.set(LENGTH, 0.08, 0.06);
          tmp.updateMatrix();
          beams.current?.setMatrixAt(i++, tmp.matrix);
        }
    if (posts.current) posts.current.instanceMatrix.needsUpdate = true;
    if (beams.current) beams.current.instanceMatrix.needsUpdate = true;
  }, []);
  const steel = dark ? '#64748b' : '#94a3b8';
  return (
    <>
      <instancedMesh ref={posts} args={[undefined, undefined, nPosts]} castShadow>
        <boxGeometry />
        <meshStandardMaterial color={steel} metalness={0.4} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={beams} args={[undefined, undefined, nBeams]}>
        <boxGeometry />
        <meshStandardMaterial color={steel} metalness={0.4} roughness={0.5} />
      </instancedMesh>
    </>
  );
}

function Selection({ cell }: { cell: TwinCell | undefined }) {
  if (!cell) return null;
  const h = cell.filled ? LOAD_H : 0.06;
  return (
    <mesh position={binCentre(cell, h)} scale={[BAY_W * 0.96, h + 0.12, DEPTH * 0.98]}>
      <boxGeometry />
      <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.9} />
    </mesh>
  );
}

/** Digital twin of one warehouse: 6 racks × 12 bays × 4 levels; bins coloured by the chosen mode. */
export default function WarehouseTwin({ cells, selected, onSelect, dark, label, summary }: Props) {
  const sel = useMemo(() => cells.find((c) => c.code === selected), [cells, selected]);
  return (
    <Scene label={label} summary={summary}>
      <Lighting dark={dark} />
      <CameraRig target={[0, 2.2, 0]} span={LENGTH + 14} frameKey="warehouse" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={() => onSelect(null)}>
        <planeGeometry args={[LENGTH + 10, DEPTH_TOTAL + 10]} />
        <meshStandardMaterial color={dark ? '#1b222c' : '#e2e8f0'} roughness={0.95} />
      </mesh>
      {Array.from({ length: RACKS / 2 - 1 }, (_, i) => (
        // Aisle floor markings (painted lines), between rack pairs.
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.005, rackZ(i * 2 + 1) + DEPTH / 2 + AISLE / 2]}
        >
          <planeGeometry args={[LENGTH, 0.08]} />
          <meshBasicMaterial color={dark ? '#475569' : '#cbd5e1'} />
        </mesh>
      ))}
      <Racking dark={dark} />
      <Bins cells={cells} onSelect={onSelect} />
      <Selection cell={sel} />
      {Array.from({ length: RACKS }, (_, r) => (
        <Label3D
          key={r}
          text={`Rack ${String.fromCharCode(65 + r)}`}
          position={[LENGTH / 2 + 0.9, LEVELS * LEVEL_H + 0.3, rackZ(r)]}
          size={0.42}
          billboard
          background={dark ? 'rgba(15,23,42,0.8)' : 'rgba(255,255,255,0.85)'}
          color={dark ? '#e2e8f0' : '#0f172a'}
        />
      ))}
    </Scene>
  );
}
