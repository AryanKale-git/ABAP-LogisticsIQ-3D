import { useMemo } from 'react';
import { kpiHistory, meta, shipments, tempClasses, vehicles } from '@/data';
import { simulateTrip } from '@/engine/coldchain/trip';
import { buildInsights, type Insight, type SensorStream } from '@/engine/insights';
import { defaultCompartments } from '@/store/slices/coldchainSlice';
import { useInventoryModel } from './useInventory';

/** A busy multi-drop reefer run, 6 h into an 8 h trip, as the dashboard's live sensor feed. */
const TRIP_MIN = 480;
const NOW_MIN = 360;

function sensorStreams(): SensorStream[] {
  const trailer = vehicles.find((v) => v.kind === 'MULTI_TEMP_TRAILER');
  if (!trailer || !defaultCompartments.length) return [];
  const trip = simulateTrip({
    seed: meta.seed % 10_000,
    durationMin: TRIP_MIN,
    compartments: defaultCompartments,
    tempClasses,
    stops: 8,
    excursionMinutes: 30,
    lengthM: trailer.innerLengthM,
  });
  const doors = trip.doors.map((d) => d.startMin);
  // The rear compartment sits by the doors, so it is the one door activity puts at risk.
  return trip.traces.slice(-1).map((t) => ({
    label: `Compartment ${t.compartment.id}`,
    tempsC: t.readings.map((r) => r.tempC),
    doorsMin: doors,
    nowMin: NOW_MIN,
  }));
}

export function useInsights(): Insight[] {
  const { rows } = useInventoryModel();
  return useMemo(
    () => buildInsights({ shipments, vehicles, kpiHistory, inventory: rows, sensors: sensorStreams() }),
    [rows],
  );
}
