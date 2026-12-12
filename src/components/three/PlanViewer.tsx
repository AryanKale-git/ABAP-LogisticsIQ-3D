import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Group } from 'three';
import { centreOfGravity } from '@/engine/physics/cog';
import type { Compartment, Item, Placement, TempClassId, Vehicle } from '@/types/domain';
import { CameraRig } from './CameraRig';
import { CargoInstances } from './cargo/CargoInstances';
import { CargoTooltip } from './cargo/CargoTooltip';
import { CurrentStepOutline } from './cargo/LoadSequenceAnimator';
import { cargoCentre, vehicleSpan } from './coords';
import { Ground } from './Ground';
import { Lighting } from './Lighting';
import { WarehouseBackdrop } from './WarehouseBackdrop';
import { AxleLoadBars, CogMarker, MaxLoadLine, TempZones } from './overlays/Overlays';
import { Scene } from './Scene';
import { VehicleModel } from './truck/VehicleModel';
import { WheelTravelContext } from './truck/wheelTravel';

export interface OverlayFlags {
  cog: boolean;
  axles: boolean;
  temp: boolean;
  loadLine: boolean;
}

export interface PlanViewerProps {
  vehicle: Vehicle;
  placements: Placement[];
  items: Map<string, Item>;
  step: number;
  animSeconds: number;
  xray: boolean;
  overlays: OverlayFlags;
  cabColor: string;
  dark: boolean;
  /** Changing this replays the drive-in. */
  driveKey: string;
  reducedMotion: boolean;
  onArrived?: () => void;
  tempClass?: TempClassId;
  setPointC?: number;
  compartments?: Compartment[];
  dropStopOf?: (p: Placement) => number | undefined;
  summary: string;
  className?: string;
}

const DRIVE_FROM = 26;
const DRIVE_S = 1.8;

/** Drives the vehicle in along -X (cab first) and spins the wheels with the distance travelled. */
function DriveIn({
  driveKey,
  skip,
  onArrived,
  children,
}: {
  driveKey: string;
  skip: boolean;
  onArrived?: () => void;
  children: ReactNode;
}) {
  const group = useRef<Group>(null);
  const travel = useRef(0);
  const state = useRef({ t0: 0, done: true });
  const arrived = useRef(onArrived);
  useEffect(() => {
    arrived.current = onArrived;
  }, [onArrived]);

  useEffect(() => {
    if (skip) {
      state.current = { t0: 0, done: true };
      if (group.current) group.current.position.x = 0;
      arrived.current?.();
      return;
    }
    state.current = { t0: performance.now(), done: false };
    if (group.current) group.current.position.x = DRIVE_FROM;
  }, [driveKey, skip]);

  useFrame(() => {
    const s = state.current;
    if (s.done || !group.current) return;
    const t = Math.min(1, (performance.now() - s.t0) / 1000 / DRIVE_S);
    const e = 1 - Math.pow(1 - t, 3);
    const x = DRIVE_FROM * (1 - e);
    travel.current += Math.abs(group.current.position.x - x);
    group.current.position.x = x;
    if (t >= 1) {
      s.done = true;
      arrived.current?.();
    }
  });

  return (
    <WheelTravelContext.Provider value={travel}>
      <group ref={group}>{children}</group>
    </WheelTravelContext.Provider>
  );
}

/** Complete 3D plan view: vehicle, instanced cargo, overlays, tooltips and camera. */
export default function PlanViewer(p: PlanViewerProps) {
  const [hover, setHover] = useState<number | null>(null);
  const v = p.vehicle;
  const visible = useMemo(() => p.placements.filter((pl) => pl.loadStep <= p.step), [p.placements, p.step]);
  const cog = useMemo(
    () => centreOfGravity(visible.map((pl) => ({ ...pl, weightKg: p.items.get(pl.itemId)?.weightKg ?? 0 }))),
    [visible, p.items],
  );
  const current = p.placements.find((pl) => pl.loadStep === p.step);
  const hovered = hover !== null ? p.placements[hover] : undefined;
  // Aim at the middle of the whole vehicle (cargo space plus cab), not just the cargo space.
  const c = cargoCentre(v);
  const target: [number, number, number] = [c[0] - (vehicleSpan(v) - v.innerLengthM) / 2, c[1], c[2]];

  return (
    <Scene label={`3D load plan for ${v.name}`} summary={p.summary} className={p.className}>
      <color attach="background" args={[p.dark ? '#151b22' : '#dfe3e8']} />
      <fog attach="fog" args={[p.dark ? '#151b22' : '#dfe3e8', 45, 110]} />
      <Lighting dark={p.dark} />
      <WarehouseBackdrop dark={p.dark} centreX={target[0]} />
      <Ground dark={p.dark} centreX={v.innerLengthM / 2} />
      <CameraRig target={target} span={vehicleSpan(v)} frameKey={v.id} />
      <DriveIn driveKey={p.driveKey} skip={p.reducedMotion} onArrived={p.onArrived}>
        <VehicleModel
          vehicle={v}
          xray={p.xray}
          cabColor={p.cabColor}
          setPointC={p.setPointC}
          compartments={p.compartments}
        />
        <CargoInstances
          placements={p.placements}
          items={p.items}
          vehicle={v}
          step={p.step}
          animSeconds={p.animSeconds}
          highlightStep={p.step}
          onHover={setHover}
        />
        {p.step > 0 && p.step < p.placements.length && <CurrentStepOutline placement={current} vehicle={v} />}
        {p.overlays.temp && (
          <TempZones vehicle={v} compartments={p.compartments ?? v.compartments} tempClass={p.tempClass} />
        )}
        {p.overlays.loadLine && <MaxLoadLine vehicle={v} />}
        {p.overlays.cog && <CogMarker cog={cog} vehicle={v} />}
        {p.overlays.axles && <AxleLoadBars cog={cog} vehicle={v} />}
        {hovered && (
          <CargoTooltip
            placement={hovered}
            item={p.items.get(hovered.itemId)}
            vehicle={v}
            dropStop={p.dropStopOf?.(hovered)}
          />
        )}
      </DriveIn>
    </Scene>
  );
}
