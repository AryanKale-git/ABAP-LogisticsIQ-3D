/**
 * A monitored cold-chain trip: one simulated logger per compartment, deviations, and an alert
 * feed in time order. Pure function of its inputs, so the page can recompute it cheaply.
 */
import type { Compartment, TempClass, TempClassId } from '@/types/domain';
import { detectDeviations, type Deviation } from './excursion';
import { plannedDoorEvents, simulateSensor, type DoorEvent, type SensorReading } from './sensorSim';
import { bandOf, setPointOf, type Band } from './tempClasses';

export interface CompartmentTrace {
  compartment: Compartment;
  band: Band;
  setPointC: number;
  readings: SensorReading[];
  deviations: Deviation[];
}

export type AlertLevel = 'info' | 'warning' | 'danger' | 'ok';

export interface Alert {
  t: number;
  level: AlertLevel;
  compartmentId?: string;
  text: string;
}

export interface TripOptions {
  seed: number;
  durationMin: number;
  compartments: Compartment[];
  tempClasses: TempClass[];
  stops: number;
  ambientC?: number;
  /** Refrigeration unit fails at this minute (affects every compartment). */
  failureAtMin?: number;
  excursionMinutes: number;
  /** Length of the cargo space, for door exposure (rear compartments feel the doors most). */
  lengthM: number;
}

export interface TripResult {
  traces: CompartmentTrace[];
  doors: DoorEvent[];
  alerts: Alert[];
}

const label = (id: TempClassId, classes: TempClass[]) => classes.find((c) => c.id === id)?.label ?? id;

export function simulateTrip(o: TripOptions): TripResult {
  const doors = plannedDoorEvents(o.seed, o.durationMin, o.stops);
  const traces = o.compartments.map((c, i): CompartmentTrace => {
    const band = bandOf(o.tempClasses, c.tempClass);
    const setPointC = setPointOf(o.tempClasses, c.tempClass);
    const readings = simulateSensor({
      setPointC,
      durationMin: o.durationMin,
      seed: o.seed * 31 + i * 7919,
      ambientC: o.ambientC,
      doorExposure: Math.min(1, Math.max(0.15, (c.fromM + c.toM) / 2 / o.lengthM) ** 1.5),
      doors,
      failureAtMin: o.failureAtMin,
      controlled: c.tempClass !== 'AMBIENT',
    });
    return {
      compartment: c,
      band,
      setPointC,
      readings,
      deviations: detectDeviations(readings, band, o.excursionMinutes),
    };
  });

  const alerts: Alert[] = [
    { t: 0, level: 'info', text: 'Trip started. Data loggers active on every compartment.' },
  ];
  for (const d of doors)
    alerts.push({ t: d.startMin, level: 'info', text: `Rear doors opened for ${d.durationMin} min.` });
  if (o.failureAtMin !== undefined)
    alerts.push({
      t: o.failureAtMin,
      level: 'danger',
      text: 'Refrigeration unit fault: compressor stopped.',
    });
  for (const tr of traces) {
    const name = `Compartment ${tr.compartment.id} (${label(tr.compartment.tempClass, o.tempClasses)})`;
    for (const d of tr.deviations) {
      const dir = d.direction === 'HIGH' ? 'above' : 'below';
      const limit = d.direction === 'HIGH' ? tr.band.maxC : tr.band.minC;
      alerts.push({
        t: d.startMin,
        level: 'warning',
        compartmentId: tr.compartment.id,
        text: `${name}: ${dir} ${limit} °C.`,
      });
      if (d.excursion && d.confirmedAtMin !== undefined)
        alerts.push({
          t: d.confirmedAtMin,
          level: 'danger',
          compartmentId: tr.compartment.id,
          text: `${name}: excursion confirmed, ${o.excursionMinutes} min ${dir} the band. Quarantine affected stock and file a report.`,
        });
      if (!d.ongoing)
        alerts.push({
          t: d.endMin + 1,
          level: 'ok',
          compartmentId: tr.compartment.id,
          text: `${name}: back in band after ${d.durationMin} min (peak ${d.peakC.toFixed(1)} °C).`,
        });
    }
  }
  alerts.sort((a, b) => a.t - b.t || order(a.level) - order(b.level));
  return { traces, doors, alerts };
}

const order = (l: AlertLevel) => ({ info: 0, warning: 1, danger: 2, ok: 3 })[l];
