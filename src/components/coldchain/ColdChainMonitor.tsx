import { Pause, Play, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { shipments, tempClasses, vehicles } from '@/data';
import { simulateTrip, type TripResult } from '@/engine/coldchain/trip';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { clockLabel, useSimClock } from '@/hooks/useSimClock';
import { formatTempC } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { Compartment, Shipment } from '@/types/domain';
import { ExcursionFeed } from './ExcursionFeed';
import { GdpChecklist } from './GdpChecklist';
import { SensorChart } from './SensorChart';

const coldShipments = shipments.filter(
  (s) => (s.freightType === 'PHARMA' || s.freightType === 'COLD_CHAIN_FOOD') && s.status !== 'DELIVERED',
);

function tripFor(s: Shipment, designer: Compartment[]) {
  const v = vehicles.find((x) => x.id === s.vehicleId);
  const multi = v?.kind === 'MULTI_TEMP_TRAILER';
  const compartments: Compartment[] = multi
    ? designer
    : [{ id: 'A', fromM: 0, toM: v?.innerLengthM ?? 9, tempClass: 'REFRIGERATED' }];
  return {
    compartments,
    lengthM: v?.innerLengthM ?? 13.3,
    durationMin: multi ? 720 : 900,
    stops: multi ? 4 : 2,
    seed: Number(s.id.replace(/\D/g, '')) || 1,
    vehicleName: v?.name ?? s.vehicleId,
  };
}

const SPEEDS = [10, 30, 90] as const;

function Panel({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-xl border bg-card p-4', className)}>
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Live (simulated) monitoring of one cold-chain shipment: loggers, excursions, alerts, GDP. */
export function ColdChainMonitor() {
  const cc = useAppStore((s) => s.coldchain);
  const setShipment = useAppStore((s) => s.setColdShipment);
  const setFailure = useAppStore((s) => s.setReeferFailure);
  const setExcMin = useAppStore((s) => s.setExcursionMinutes);
  const reduced = useReducedMotion();

  const shipment =
    coldShipments.find((s) => s.id === cc.shipmentId) ??
    coldShipments.find((s) => s.status === 'EXCURSION') ??
    coldShipments[0]!;
  const trip = useMemo(() => tripFor(shipment, cc.compartments), [shipment, cc.compartments]);
  // A shipment already flagged EXCURSION in the seed data always has a reefer fault.
  const failureAtMin =
    cc.reeferFailure || shipment.status === 'EXCURSION' ? Math.round(trip.durationMin * 0.55) : undefined;
  const result: TripResult = useMemo(
    () =>
      simulateTrip({
        seed: trip.seed,
        durationMin: trip.durationMin,
        compartments: trip.compartments,
        tempClasses,
        stops: trip.stops,
        failureAtMin,
        excursionMinutes: cc.excursionMinutes,
        lengthM: trip.lengthM,
      }),
    [trip, failureAtMin, cc.excursionMinutes],
  );

  const clock = useSimClock(trip.durationMin, `${shipment.id}|${failureAtMin}`, reduced);
  const [selId, setSelId] = useState('A');
  const sel = result.traces.find((t) => t.compartment.id === selId) ?? result.traces[0]!;
  const confirmed = result.traces.reduce(
    (n, t) =>
      n + t.deviations.filter((d) => d.excursion && (d.confirmedAtMin ?? Infinity) <= clock.now).length,
    0,
  );
  const productTrace = result.traces.find((t) => t.compartment.tempClass !== 'AMBIENT') ?? result.traces[0]!;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3 text-xs">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">Shipment</span>
          <select
            value={shipment.id}
            onChange={(e) => setShipment(e.target.value)}
            className="h-8 rounded-md border bg-background px-2"
          >
            {coldShipments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} · {s.lane} · {s.status.replace('_', ' ').toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <div className="text-muted-foreground">
          <div>{trip.vehicleName}</div>
          <div className="tabular">
            {trip.compartments.length} logger{trip.compartments.length > 1 ? 's' : ''} · {trip.stops} stops ·{' '}
            {Math.round(trip.durationMin / 60)} h trip
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            className="size-8"
            onClick={clock.playing ? clock.pause : clock.play}
            aria-label={clock.playing ? 'Pause simulation' : 'Play simulation'}
          >
            {clock.playing ? <Pause /> : <Play />}
          </Button>
          <input
            type="range"
            min={0}
            max={trip.durationMin}
            value={clock.now}
            onChange={(e) => clock.seek(Number(e.target.value))}
            aria-label="Simulated time"
            aria-valuetext={clockLabel(clock.now)}
            className="w-36 accent-primary"
          />
          <span className="w-12 font-semibold tabular">{clockLabel(clock.now)}</span>
          <select
            aria-label="Simulation speed"
            value={clock.speed}
            onChange={(e) => clock.setSpeed(Number(e.target.value))}
            className="h-8 rounded-md border bg-background px-2"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s} min/s
              </option>
            ))}
          </select>
          <label
            className="flex items-center gap-1.5"
            title="Excursion = outside the band for at least this long"
          >
            Excursion after
            <select
              value={cc.excursionMinutes}
              onChange={(e) => setExcMin(Number(e.target.value))}
              className="h-8 rounded-md border bg-background px-2"
            >
              {[10, 15, 30, 60].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          </label>
          <Button
            size="sm"
            variant={cc.reeferFailure ? 'destructive' : 'outline'}
            aria-pressed={cc.reeferFailure}
            onClick={() => setFailure(!cc.reeferFailure)}
            disabled={shipment.status === 'EXCURSION'}
            title={
              shipment.status === 'EXCURSION'
                ? 'This shipment already has a reefer fault in the seed data'
                : undefined
            }
          >
            <Zap /> Reefer failure
          </Button>
        </div>
      </div>

      <div role="tablist" aria-label="Compartments" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {result.traces.map((t) => {
          const r = t.readings[Math.min(clock.now, t.readings.length - 1)]!;
          const devNow = t.deviations.find((d) => d.startMin <= clock.now && d.endMin >= clock.now);
          const exc = devNow && devNow.excursion && (devNow.confirmedAtMin ?? Infinity) <= clock.now;
          const tc = tempClasses.find((x) => x.id === t.compartment.tempClass);
          return (
            <button
              key={t.compartment.id}
              type="button"
              role="tab"
              aria-selected={t === sel}
              onClick={() => setSelId(t.compartment.id)}
              className={cn(
                'rounded-xl border bg-card p-3 text-left transition-all hover:-translate-y-0.5',
                t === sel && 'ring-2 ring-primary',
                exc ? 'border-red-500/60' : devNow ? 'border-amber-500/60' : '',
              )}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full"
                    style={{ background: tc?.colorHex }}
                    aria-hidden="true"
                  />
                  Compartment {t.compartment.id} · {tc?.label}
                </span>
                {r.doorOpen && <span className="rounded bg-muted px-1">door open</span>}
              </div>
              <div
                className={cn(
                  'mt-1 text-2xl font-semibold tabular',
                  exc ? 'text-red-500' : devNow ? 'text-amber-500' : '',
                )}
              >
                {formatTempC(r.tempC)}
              </div>
              <div className="text-[11px] text-muted-foreground tabular">
                Set point {formatTempC(t.setPointC)} ·{' '}
                {exc
                  ? 'EXCURSION'
                  : devNow
                    ? `outside band ${clock.now - devNow.startMin + 1} min`
                    : 'in band'}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title={`Logger: compartment ${sel.compartment.id}`}>
          <SensorChart
            trace={sel}
            doors={result.doors}
            now={clock.now}
            durationMin={trip.durationMin}
            color={tempClasses.find((x) => x.id === sel.compartment.tempClass)?.colorHex ?? '#14b8a6'}
          />
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <Legend swatch="bg-teal-500/30" text="Allowed band" />
            <Legend swatch="bg-slate-400/40" text="Doors open" />
            <Legend swatch="bg-amber-500/40" text="Outside band (short)" />
            <Legend swatch="bg-red-500/40" text={`Excursion (≥ ${cc.excursionMinutes} min)`} />
          </p>
        </Panel>
        <Panel title="Alert feed">
          <ExcursionFeed alerts={result.alerts} now={clock.now} />
        </Panel>
      </div>

      <Panel title="GDP checklist">
        <GdpChecklist
          shipmentId={shipment.id}
          trace={productTrace}
          confirmedExcursions={confirmed}
          tripDone={clock.now >= trip.durationMin}
        />
      </Panel>
    </div>
  );
}

function Legend({ swatch, text }: { swatch: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('inline-block h-2.5 w-4 rounded-sm', swatch)} aria-hidden="true" />
      {text}
    </span>
  );
}
