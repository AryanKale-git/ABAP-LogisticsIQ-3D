import type { Compartment, Vehicle } from '@/types/domain';
import { deckHeight, isSemitrailer } from '../coords';
import {
  Container,
  CurtainsideTrailer,
  IndianTruck32ft,
  LightTruck19ft,
  MultiTempTrailer,
  ReeferTrailer,
  Van,
} from './Bodies';
import { Chassis } from './Chassis';
import { TractorCab } from './TractorCab';
import { Axle } from './Wheels';

interface Props {
  vehicle: Vehicle;
  xray: boolean;
  cabColor: string;
  /** Reefer set-point shown on the unit display (°C). */
  setPointC?: number;
  /** Overrides the vehicle's compartments (compartment designer). */
  compartments?: Compartment[];
}

const CONTAINER_COLORS: Record<string, string> = {
  CONTAINER_20: '#3f6f8f',
  CONTAINER_40: '#5b5f97',
  CONTAINER_40HC: '#8f4a55',
};

/**
 * Procedural vehicle: cab + chassis + body for the given vehicle master data. The cargo space's
 * front wall is at X = 0 and its floor at Y = deckHeight(vehicle), matching coords.ts.
 */
export function VehicleModel({ vehicle: v, xray, cabColor, setPointC = 5, compartments }: Props) {
  const deckY = deckHeight(v);
  const L = v.innerLengthM;
  const W = v.innerWidthM;
  const H = v.innerHeightM;
  const body = { L, W, H, deckY, xray };
  const model = v.model ?? 'CURTAINSIDE';

  if (model === 'VAN') {
    return (
      <group>
        <Van {...body} cabColor={cabColor} />
        <Axle x={v.kingpinPosM ?? -0.8} trackWidth={W - 0.1} radius={0.34} />
        <Axle x={v.axleGroupPosM ?? L * 0.75} trackWidth={W - 0.1} radius={0.34} />
      </group>
    );
  }

  const semi = isSemitrailer(v);
  let bodyEl: React.ReactNode;
  switch (model) {
    case 'REEFER':
      bodyEl = <ReeferTrailer {...body} setPointC={setPointC} />;
      break;
    case 'MULTI_TEMP':
      bodyEl = <MultiTempTrailer {...body} compartments={compartments ?? v.compartments ?? []} />;
      break;
    case 'CONTAINER_20':
    case 'CONTAINER_40':
    case 'CONTAINER_40HC':
      bodyEl = <Container {...body} color={CONTAINER_COLORS[model]} />;
      break;
    case 'INDIAN_32FT':
      bodyEl = <IndianTruck32ft {...body} />;
      break;
    case 'LIGHT_19FT':
      bodyEl = <LightTruck19ft {...body} />;
      break;
    default:
      bodyEl = <CurtainsideTrailer {...body} />;
  }

  const axleGroupX = v.axleGroupPosM ?? L * 0.8;
  const reeferOffset = model === 'REEFER' || model === 'MULTI_TEMP' ? 0.45 : 0;

  return (
    <group>
      {bodyEl}
      {semi ? (
        <>
          <Chassis L={L} W={W} deckY={deckY} axleGroupX={axleGroupX} axles={3} landingGear />
          <TractorCab
            color={cabColor}
            variant="tractor"
            rearX={-0.55 - reeferOffset}
            fifthWheelX={v.kingpinPosM ?? 1.2}
            width={2.45}
          />
        </>
      ) : (
        <>
          <Chassis
            L={L}
            W={W}
            deckY={deckY}
            axleGroupX={axleGroupX}
            axles={L > 8 ? 2 : 1}
            fromX={-2}
            wheelRadius={0.48}
          />
          <TractorCab
            color={cabColor}
            variant="rigid"
            rearX={-0.12 - reeferOffset}
            frontAxleX={v.kingpinPosM ?? -1.4}
            width={Math.min(2.4, W + 0.1)}
            height={Math.min(2.5, H + 0.3)}
          />
        </>
      )}
    </group>
  );
}
