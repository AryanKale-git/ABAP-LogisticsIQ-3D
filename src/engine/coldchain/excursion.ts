/**
 * Excursion detection: a reading outside the allowed band starts a deviation; it becomes an
 * excursion when it lasts at least `minDurationMin` (e.g. 30 min, configurable). Short
 * deviations are reported as warnings only.
 */
import type { SensorReading } from './sensorSim';
import type { Band } from './tempClasses';

export interface Deviation {
  startMin: number;
  /** Last minute outside the band (inclusive). */
  endMin: number;
  durationMin: number;
  direction: 'HIGH' | 'LOW';
  /** Worst temperature reached. */
  peakC: number;
  /** True when the deviation lasted at least the excursion threshold. */
  excursion: boolean;
  /** Minute the threshold was crossed (when `excursion`). */
  confirmedAtMin?: number;
  /** Still outside the band at the last reading. */
  ongoing: boolean;
}

export function detectDeviations(readings: SensorReading[], band: Band, minDurationMin: number): Deviation[] {
  const out: Deviation[] = [];
  if (!readings.length) return out;
  const step = readings.length > 1 ? readings[1]!.t - readings[0]!.t : 1;
  let cur: { start: number; last: number; dir: 'HIGH' | 'LOW'; peak: number } | null = null;

  const close = (ongoing: boolean) => {
    if (!cur) return;
    const duration = cur.last - cur.start + step;
    out.push({
      startMin: cur.start,
      endMin: cur.last,
      durationMin: duration,
      direction: cur.dir,
      peakC: cur.peak,
      excursion: duration >= minDurationMin,
      confirmedAtMin: duration >= minDurationMin ? cur.start + minDurationMin - step : undefined,
      ongoing,
    });
    cur = null;
  };

  for (const r of readings) {
    const dir = r.tempC > band.maxC ? 'HIGH' : r.tempC < band.minC ? 'LOW' : null;
    if (dir && cur && cur.dir === dir) {
      cur.last = r.t;
      cur.peak = dir === 'HIGH' ? Math.max(cur.peak, r.tempC) : Math.min(cur.peak, r.tempC);
    } else {
      close(false);
      if (dir) cur = { start: r.t, last: r.t, dir, peak: r.tempC };
    }
  }
  close(true);
  return out;
}

/** Minutes spent outside the band in total. */
export const minutesOutside = (devs: Deviation[]) => devs.reduce((s, d) => s + d.durationMin, 0);
