/**
 * Simulated data-logger stream for one reefer compartment. Deterministic for a given seed.
 *
 * Model (per minute):
 *   - Mean-reverting random walk (Ornstein-Uhlenbeck) toward the set point while the unit runs.
 *   - Door-open events pull the air toward the outside temperature; compartments nearer the rear
 *     doors feel them more (`doorExposure` 0..1).
 *   - An optional reefer fault stops active cooling: temperature then relaxes toward the
 *     outside temperature with time constant `failureTauMin`.
 * Values are illustrative, not a thermal model of any real unit.
 */
import { createRng } from '@/lib/rng';

export interface SensorReading {
  /** Minutes since trip start. */
  t: number;
  tempC: number;
  doorOpen: boolean;
}

export interface DoorEvent {
  startMin: number;
  durationMin: number;
}

export interface SensorSimOptions {
  setPointC: number;
  /** Trip length in minutes. */
  durationMin: number;
  seed: number;
  /** Outside air temperature (°C). */
  ambientC?: number;
  /** 0 = front compartment (shielded), 1 = at the rear doors. */
  doorExposure?: number;
  doors?: DoorEvent[];
  /** Minute at which the refrigeration unit fails; undefined = no failure. */
  failureAtMin?: number;
  failureTauMin?: number;
  /** Active control: false for an ambient compartment, which just follows the cabin air. */
  controlled?: boolean;
}

const THETA = 0.12; // mean reversion per minute
const SIGMA = 0.09; // noise per sqrt(minute)
const DOOR_RATE = 0.06; // fraction of the gap to ambient closed per minute with the door open

export function simulateSensor(o: SensorSimOptions): SensorReading[] {
  const rng = createRng(o.seed);
  const ambient = o.ambientC ?? 32;
  const exposure = o.doorExposure ?? 1;
  const tau = o.failureTauMin ?? 240;
  const controlled = o.controlled ?? true;
  const doors = o.doors ?? [];
  const out: SensorReading[] = [];
  let T = o.setPointC + rng.normal(0, 0.2);

  for (let t = 0; t <= o.durationMin; t++) {
    const doorOpen = doors.some((d) => t >= d.startMin && t < d.startMin + d.durationMin);
    const failed = o.failureAtMin !== undefined && t >= o.failureAtMin;
    if (controlled && !failed) T += THETA * (o.setPointC - T) + SIGMA * rng.normal();
    else {
      // Passive drift toward outside air (slow for a loaded, insulated body).
      const target = controlled ? ambient : o.setPointC + 4 * Math.sin((t / 1440) * 2 * Math.PI);
      T += (target - T) / (controlled ? tau : 90) + SIGMA * 0.6 * rng.normal();
    }
    if (doorOpen) T += DOOR_RATE * exposure * (ambient - T);
    out.push({ t, tempC: Math.round(T * 100) / 100, doorOpen });
  }
  return out;
}

/** Delivery stops of a multi-drop route: doors open for a few minutes at each stop. */
export function plannedDoorEvents(seed: number, durationMin: number, stops: number): DoorEvent[] {
  const rng = createRng(seed ^ 0x5eed);
  const events: DoorEvent[] = [{ startMin: 8, durationMin: rng.int(6, 10) }]; // loading at origin
  for (let i = 1; i <= stops; i++) {
    const at = Math.round((durationMin * i) / (stops + 1) + rng.int(-25, 25));
    events.push({ startMin: at, durationMin: rng.int(4, 12) });
  }
  // One unplanned long door opening (driver check / slow unloading) on longer trips.
  if (durationMin > 600)
    events.push({ startMin: Math.round(durationMin * 0.62), durationMin: rng.int(14, 22) });
  return events.sort((a, b) => a.startMin - b.startMin);
}

/**
 * Controlled-room-temperature trip in a non-reefer vehicle: daily outside-temperature cycle
 * damped by the truck body. Used for the MKT demonstration.
 */
export function simulateCrtTrip(seed: number, hours: number, climate: 'MILD' | 'HOT'): SensorReading[] {
  const rng = createRng(seed);
  const [mean, swing] = climate === 'HOT' ? [25.6, 3.3] : [21, 3];
  const out: SensorReading[] = [];
  let noise = 0;
  for (let t = 0; t <= hours * 60; t += 15) {
    noise = 0.85 * noise + rng.normal(0, 0.35);
    // Peak mid-afternoon (trip starts at 06:00).
    const daily = Math.sin(((t / 60 + 6 - 9) / 24) * 2 * Math.PI);
    out.push({ t, tempC: Math.round((mean + swing * daily + noise) * 100) / 100, doorOpen: false });
  }
  return out;
}
