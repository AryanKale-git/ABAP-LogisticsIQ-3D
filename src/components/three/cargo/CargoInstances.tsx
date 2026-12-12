import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import type { Item, Placement, Vehicle } from '@/types/domain';
import { boxCentre, deckHeight } from '../coords';

interface Props {
  placements: Placement[];
  items: Map<string, Item>;
  vehicle: Vehicle;
  /** Boxes with loadStep ≤ step are shown; the box at `step` animates in. */
  step: number;
  /** Seconds for one box to slide into place; 0 = no animation. */
  animSeconds: number;
  highlightStep?: number;
  onHover?: (index: number | null) => void;
}

/** Visual gap between neighbouring boxes so stacks read as separate units. */
const GAP = 0.985;
const tmp = new Object3D();
const color = new Color();

/**
 * All cargo boxes in one InstancedMesh (one draw call; smooth with 400+ boxes).
 * Expects placements sorted by loadStep.
 */
export function CargoInstances({
  placements,
  items,
  vehicle,
  step,
  animSeconds,
  highlightStep,
  onHover,
}: Props) {
  const ref = useRef<InstancedMesh>(null);
  const deckY = deckHeight(vehicle);
  const centres = useMemo(
    () => placements.map((p) => boxCentre(p, vehicle, deckY)),
    [placements, vehicle, deckY],
  );
  const anim = useRef({ index: -1, t0: 0 });

  // Colours: one per SKU, lighter for the highlighted step.
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    placements.forEach((p, i) => {
      color.set(items.get(p.itemId)?.colorHex ?? '#94a3b8');
      if (highlightStep !== undefined && p.loadStep === highlightStep) color.lerp(new Color('#ffffff'), 0.45);
      m.setColorAt(i, color);
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [placements, items, highlightStep]);

  const writeMatrices = (progressIndex: number, progress: number) => {
    const m = ref.current;
    if (!m) return;
    placements.forEach((p, i) => {
      const visible = p.loadStep <= step;
      const [cx, cy, cz] = centres[i]!;
      if (!visible) {
        tmp.position.set(cx, cy, cz);
        tmp.scale.set(0, 0, 0);
      } else if (i === progressIndex && progress < 1) {
        // Slide in through the rear doors, then drop into place.
        const e = 1 - Math.pow(1 - progress, 3);
        const startX = vehicle.innerLengthM + 1.2 + p.l / 2;
        const lift = Math.max(0, 0.35 * (1 - e * 1.4));
        tmp.position.set(startX + (cx - startX) * e, cy + lift, cz);
        tmp.scale.set(p.l * GAP, p.h * GAP, p.w * GAP);
      } else {
        tmp.position.set(cx, cy, cz);
        tmp.scale.set(p.l * GAP, p.h * GAP, p.w * GAP);
      }
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.count = placements.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  };

  // On a new step, start the slide-in for the newest box (or snap when animation is off).
  useEffect(() => {
    const idx = placements.findIndex((p) => p.loadStep === step);
    anim.current = { index: animSeconds > 0 ? idx : -1, t0: performance.now() };
    writeMatrices(anim.current.index, animSeconds > 0 ? 0 : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- writeMatrices reads the latest props
  }, [step, placements, centres, animSeconds]);

  useFrame(() => {
    const a = anim.current;
    if (a.index < 0) return;
    const progress = Math.min(1, (performance.now() - a.t0) / 1000 / animSeconds);
    writeMatrices(a.index, progress);
    if (progress >= 1) a.index = -1;
  });

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined && placements[e.instanceId]!.loadStep <= step) onHover?.(e.instanceId);
  };

  return (
    <instancedMesh
      key={placements.length}
      ref={ref}
      args={[undefined, undefined, Math.max(1, placements.length)]}
      castShadow
      receiveShadow
      onPointerMove={handleMove}
      onPointerOut={() => onHover?.(null)}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.6} metalness={0.05} />
    </instancedMesh>
  );
}
