import { useLayoutEffect, useMemo, useRef } from 'react';
import { isSoftwareRenderer } from '@/lib/gpu';
import { BackSide, Color, Object3D, type InstancedMesh } from 'three';

/**
 * Procedural warehouse hall around the truck: concrete floor, walls, roof trusses with light panels,
 * blue pallet racking filled with cardboard cartons and wrapped loads, dock doors and floor stacks.
 * Everything is generated from fixed numbers (no randomness, no external models or textures).
 * The truck stands in an open loading bay in the middle; racks stand behind it (-z) and far in front (+z).
 */

const BAY = 2.7; // bay width along x (m)
const RACK_DEPTH = 1.1;
const LEVELS = [0.12, 1.72, 3.32, 4.92]; // beam heights where loads stand
const UPRIGHT_H = 6.4;
const HALL = { minZ: -27, maxZ: 46, halfX: 36, height: 11.5 };

/** Racks: each row is a line of bays along x at a given z (front face of the row). */
const ROWS = [-11.5, -12.65, -17.8, -18.95, -24.6, 31, 32.15, 37.3, 38.45];
const BAYS_PER_ROW = 20;

/** Deterministic 0..1 hash of three integers. */
function hash(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

interface Box {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: string;
}

const CARTON = ['#c49a6c', '#b88a58', '#d2ad80', '#a97c4f'];
const WRAP = '#e6eaee';
const PALLET = '#9c7a52';

function buildScene(cx: number, dark: boolean, lite: boolean) {
  const upright = dark ? '#2d6db0' : '#2f74c0';
  const beam = dark ? '#5d84ad' : '#6d93bb';
  const steel: Box[] = [];
  const loads: Box[] = [];
  const x0 = cx - (BAYS_PER_ROW * BAY) / 2;

  // Without a GPU, keep only the two rows nearest the truck.
  const rows = lite ? ROWS.filter((z) => z > -13 && z < 0) : ROWS;
  rows.forEach((zFront, r) => {
    const zc = zFront + (zFront < 0 ? -RACK_DEPTH / 2 : RACK_DEPTH / 2);
    // Uprights at every bay boundary, front and back.
    for (let b = 0; b <= BAYS_PER_ROW; b++) {
      for (const dz of [-RACK_DEPTH / 2, RACK_DEPTH / 2]) {
        steel.push({ x: x0 + b * BAY, y: UPRIGHT_H / 2, z: zc + dz, sx: 0.09, sy: UPRIGHT_H, sz: 0.09, color: upright });
      }
    }
    // Beams along the whole row at each level (front and back).
    for (const y of LEVELS.slice(1)) {
      for (const dz of [-RACK_DEPTH / 2, RACK_DEPTH / 2]) {
        steel.push({ x: cx, y: y - 0.07, z: zc + dz, sx: BAYS_PER_ROW * BAY, sy: 0.12, sz: 0.06, color: beam });
      }
    }
    // Two loads per bay per level; a few slots stay empty.
    for (let b = 0; b < BAYS_PER_ROW; b++) {
      LEVELS.forEach((y, l) => {
        for (let s = 0; s < 2; s++) {
          const h = hash(r, b * 7 + s, l);
          if (h < 0.14) continue;
          const x = x0 + b * BAY + BAY * (s === 0 ? 0.27 : 0.73);
          const height = 0.85 + hash(b, r * 3 + l, s) * 0.5;
          loads.push({ x, y: y + 0.07, z: zc, sx: 1.15, sy: 0.14, sz: 1.0, color: PALLET });
          const wrapped = h > 0.82;
          loads.push({
            x,
            y: y + 0.14 + height / 2,
            z: zc,
            sx: 1.1,
            sy: height,
            sz: 0.98,
            color: wrapped ? WRAP : CARTON[Math.floor(hash(l, b, r) * CARTON.length)]!,
          });
        }
      });
    }
  });

  // Floor stacks of cartons along the far end wall (loading area), away from the truck.
  for (let i = 0; i < 10; i++) {
    const x = cx - HALL.halfX + 2.2 + (i % 2) * 1.5;
    const z = -7 + Math.floor(i / 2) * 4.2;
    const tiers = 1 + Math.floor(hash(i, 3, 9) * 3);
    loads.push({ x, y: 0.07, z, sx: 1.2, sy: 0.14, sz: 1.0, color: PALLET });
    for (let t = 0; t < tiers; t++) {
      loads.push({ x, y: 0.14 + t * 0.6 + 0.3, z, sx: 1.1, sy: 0.58, sz: 0.95, color: CARTON[(i + t) % CARTON.length]! });
    }
  }
  return { steel, loads };
}

function BoxInstances({ boxes, roughness = 0.85, castShadow = false }: { boxes: Box[]; roughness?: number; castShadow?: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    const c = new Color();
    boxes.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z);
      o.scale.set(b.sx, b.sy, b.sz);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(b.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [boxes]);
  return (
    <instancedMesh key={boxes.length} ref={ref} args={[undefined, undefined, boxes.length]} castShadow={castShadow} receiveShadow>
      <boxGeometry />
      <meshStandardMaterial roughness={roughness} />
    </instancedMesh>
  );
}

/** Warehouse background for the load planner. `centreX` is the middle of the truck along x. */
export function WarehouseBackdrop({ dark, centreX }: { dark: boolean; centreX: number }) {
  const lite = isSoftwareRenderer();
  const { steel, loads } = useMemo(() => buildScene(centreX, dark, lite), [centreX, dark, lite]);
  const wall = dark ? '#1c232c' : '#dfe3e8';
  const wallLow = dark ? '#252e39' : '#c9d0d8';
  const floor = dark ? '#171d24' : '#cdd2d8';
  const truss = dark ? '#3a4552' : '#9aa5b1';
  const hallW = HALL.halfX * 2;
  const hallD = HALL.maxZ - HALL.minZ;
  const midZ = (HALL.maxZ + HALL.minZ) / 2;

  const trusses = useMemo(() => {
    const t: Box[] = [];
    for (let x = -HALL.halfX + 3; x < HALL.halfX; x += 6) {
      t.push({ x: centreX + x, y: HALL.height - 0.5, z: midZ, sx: 0.25, sy: 0.5, sz: hallD, color: truss });
    }
    for (let z = HALL.minZ + 4; z < HALL.maxZ; z += 8) {
      t.push({ x: centreX, y: HALL.height - 0.9, z, sx: hallW, sy: 0.12, sz: 0.12, color: truss });
    }
    return t;
  }, [centreX, midZ, hallD, hallW, truss]);

  const lights = useMemo(() => {
    const l: [number, number][] = [];
    for (let x = -HALL.halfX + 6; x < HALL.halfX - 3; x += 6) {
      for (let z = HALL.minZ + 6; z < HALL.maxZ - 4; z += 8) l.push([centreX + x, z]);
    }
    return l;
  }, [centreX]);

  return (
    <group>
      {/* Concrete floor with a pale painted loading bay around the truck */}
      <mesh rotation-x={-Math.PI / 2} position={[centreX, -0.002, midZ]} receiveShadow>
        <planeGeometry args={[hallW, hallD]} />
        <meshStandardMaterial color={floor} roughness={0.95} />
      </mesh>
      {[-5.2, 5.2].map((z) => (
        <mesh key={z} rotation-x={-Math.PI / 2} position={[centreX, 0.003, z]}>
          <planeGeometry args={[hallW - 8, 0.12]} />
          <meshStandardMaterial color={dark ? '#5b6672' : '#f8fafc'} roughness={0.8} />
        </mesh>
      ))}

      {/* Walls and roof (inside faces only, so the camera can orbit outside without the walls blocking the view) */}
      <mesh position={[centreX, HALL.height / 2 - 0.05, midZ]}>
        <boxGeometry args={[hallW, HALL.height, hallD]} />
        <meshStandardMaterial color={wall} roughness={0.95} side={BackSide} />
      </mesh>
      {/* Darker lower wall band on the back wall */}
      <mesh position={[centreX, 1.2, HALL.minZ + 0.02]}>
        <planeGeometry args={[hallW, 2.4]} />
        <meshStandardMaterial color={wallLow} roughness={0.95} />
      </mesh>
      {/* Dock doors on the end wall behind the truck's rear doors */}
      {[-9, -3, 3, 9].map((z) => (
        <group key={z} position={[centreX + HALL.halfX - 0.03, 0, z]} rotation-y={-Math.PI / 2}>
          <mesh position={[0, 2.1, 0]}>
            <planeGeometry args={[3.2, 4.2]} />
            <meshStandardMaterial color={dark ? '#2c3540' : '#b9c2cc'} roughness={0.7} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={i} position={[0, 0.3 + i * 0.52, 0.01]}>
              <planeGeometry args={[3.2, 0.03]} />
              <meshStandardMaterial color={dark ? '#3c4855' : '#a3adb8'} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Roof trusses and light panels */}
      <BoxInstances boxes={trusses} roughness={0.6} />
      {lights.map(([x, z]) => (
        <mesh key={`${x}-${z}`} rotation-x={Math.PI / 2} position={[x, HALL.height - 1.05, z]}>
          <planeGeometry args={[2.4, 0.35]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={dark ? 1.4 : 0.8} />
        </mesh>
      ))}

      {/* Racking and stored goods */}
      <BoxInstances boxes={steel} roughness={0.5} />
      <BoxInstances boxes={loads} castShadow={false} />
    </group>
  );
}
