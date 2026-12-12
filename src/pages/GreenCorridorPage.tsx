import { HeartPulse, Pause, Play, RotateCcw } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { FullscreenFrame } from '@/components/ui/FullscreenButton';
import {
  CheckpointTimeline,
  EtaComparisonCard,
  PackagingCard,
  StakeholderPanel,
  ViabilityCountdown,
} from '@/components/corridor/CorridorPanels';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/PageHeader';
import { corridorScenarios, organViability, tempClasses } from '@/data';
import { loadRoute } from '@/data/routes';
import {
  checkpointTimeline,
  compareEta,
  corridorLine,
  distanceAtTime,
  normalLine,
  PERIOD_LABEL,
  pointAlong,
  routeTimeS,
  type Period,
} from '@/engine/corridor/eta';
import { corridorMessages } from '@/engine/corridor/messages';
import type { CorridorRoute, LngLat } from '@/engine/corridor/types';
import { viability } from '@/engine/corridor/viability';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useSimClock } from '@/hooks/useSimClock';
import { formatMmss } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

const CorridorMap = lazy(() => import('@/components/corridor/CorridorMap'));

const CARGO_LABEL: Record<string, string> = {
  HEART: 'Donor heart',
  LUNGS: 'Donor lungs',
  LIVER: 'Donor liver',
  PANCREAS: 'Donor pancreas',
  KIDNEY: 'Donor kidney',
  BLOOD_UNITS: 'Blood units',
  EMERGENCY_DRUGS: 'Emergency drugs',
  OXYGEN: 'Oxygen cylinders',
};

function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border bg-card p-4', className)}>
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export default function GreenCorridorPage() {
  const scenarioId = useAppStore((s) => s.corridor.scenarioId);
  const setScenario = useAppStore((s) => s.setCorridorScenario);
  const tileUrl = useAppStore((s) => s.settings.tileUrl);
  const reduced = useReducedMotion();
  const sc = corridorScenarios.find((c) => c.id === scenarioId) ?? corridorScenarios[0]!;
  const [period, setPeriod] = useState<Period>('PEAK');
  const [beforeMin, setBeforeMin] = useState(120);
  const [handoverMin, setHandoverMin] = useState(20);
  const [loaded, setLoaded] = useState<{ file: string; route: CorridorRoute } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const route = loaded?.file === sc.routeFile ? loaded.route : null;

  useEffect(() => {
    let live = true;
    loadRoute(sc.routeFile)
      .then((r) => live && setLoaded({ file: sc.routeFile, route: r }))
      .catch((e: unknown) => live && setFailed(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [sc.routeFile]);

  const model = useMemo(() => {
    if (!route) return null;
    const corridor = corridorLine(route);
    const segs = corridor.properties.segments;
    const passes = checkpointTimeline(route, period, sc.id.length * 97 + sc.distanceKm * 10);
    const plannedS = routeTimeS(segs, 'CORRIDOR', period);
    const lastDelay = passes.length
      ? passes[passes.length - 1]!.actualS - passes[passes.length - 1]!.plannedS
      : 0;
    const arrivalS = plannedS + lastDelay;
    const ends = route.features.filter(
      (f) => f.properties.role === 'origin' || f.properties.role === 'destination',
    );
    const pt = (role: string) => ends.find((f) => f.properties.role === role)!.geometry.coordinates as LngLat;
    return {
      corridor,
      normal: normalLine(route),
      segs,
      passes,
      eta: compareEta(route, period),
      plannedS,
      arrivalS,
      origin: pt('origin'),
      destination: pt('destination'),
    };
  }, [route, period, sc.id, sc.distanceKm]);

  const clock = useSimClock(model?.arrivalS ?? 1, `${sc.id}|${period}|${!!model}`, reduced);
  const elapsed = model ? clock.now : 0;

  const window = [...organViability.organs, ...organViability.otherCargo].find((w) => w.id === sc.cargo) ?? {
    id: sc.cargo,
    label: sc.cargo,
    minHours: 4,
    maxHours: 6,
  };
  const label = CARGO_LABEL[sc.cargo] ?? sc.cargo;
  const travelMin = (model?.arrivalS ?? 0) / 60;
  const via = viability(window, beforeMin, travelMin, handoverMin);
  const remainingLiveS = window.minHours * 3600 - beforeMin * 60 - elapsed;

  const ambulance = useMemo(() => {
    if (!model) return null;
    // Map elapsed time onto the delayed timeline by scaling plan time to the actual arrival.
    const planT = (elapsed * model.plannedS) / Math.max(1, model.arrivalS);
    return pointAlong(model.corridor.geometry.coordinates, distanceAtTime(model.segs, planT, period));
  }, [model, elapsed, period]);

  const messages = useMemo(
    () =>
      model
        ? corridorMessages(label, sc.originHospital, sc.destinationHospital, model.passes, model.arrivalS)
        : [],
    [model, label, sc.originHospital, sc.destinationHospital],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Green Corridor"
        description="Plan and watch a cleared priority route for time-critical medical cargo. Routes are real roads; hospitals, timings and the run itself are simulated."
      />

      <div role="radiogroup" aria-label="Corridor scenario" className="grid gap-3 md:grid-cols-3">
        {corridorScenarios.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={c.id === sc.id}
            onClick={() => setScenario(c.id)}
            className={cn(
              'rounded-xl border bg-card p-3 text-left transition-all hover:-translate-y-0.5',
              c.id === sc.id ? 'border-corridor ring-1 ring-corridor/50' : 'border-corridor/20',
            )}
          >
            <div className="flex items-center gap-2 text-sm font-medium">
              <HeartPulse className="size-4 text-corridor" aria-hidden="true" /> {c.name}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {c.originHospital} → {c.destinationHospital}
            </div>
            <div className="mt-1 text-xs text-corridor tabular">{c.distanceKm} km corridor</div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3 text-xs">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">Departure</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            className="h-8 rounded-md border bg-background px-2"
          >
            {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
              <option key={p} value={p}>
                {PERIOD_LABEL[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">Clock already running (min)</span>
          <input
            type="number"
            min={0}
            max={2000}
            value={beforeMin}
            onChange={(e) => setBeforeMin(Math.max(0, Number(e.target.value) || 0))}
            className="h-8 w-24 rounded-md border bg-background px-2 tabular"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">Handover at destination (min)</span>
          <input
            type="number"
            min={0}
            max={240}
            value={handoverMin}
            onChange={(e) => setHandoverMin(Math.max(0, Number(e.target.value) || 0))}
            className="h-8 w-24 rounded-md border bg-background px-2 tabular"
          />
        </label>
        <div className="ml-auto flex items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            className="size-8"
            onClick={clock.playing ? clock.pause : clock.play}
            aria-label={clock.playing ? 'Pause run' : 'Play run'}
            disabled={!model}
          >
            {clock.playing ? <Pause /> : <Play />}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            onClick={() => clock.seek(0)}
            aria-label="Back to departure"
          >
            <RotateCcw />
          </Button>
          <input
            type="range"
            min={0}
            max={Math.round(model?.arrivalS ?? 1)}
            value={elapsed}
            onChange={(e) => clock.seek(Number(e.target.value))}
            aria-label="Elapsed time"
            aria-valuetext={`T+${formatMmss(elapsed)}`}
            className="w-40 accent-[var(--corridor)]"
          />
          <span className="w-16 font-semibold tabular">T+{formatMmss(elapsed)}</span>
          <select
            aria-label="Playback speed"
            value={clock.speed}
            onChange={(e) => clock.setSpeed(Number(e.target.value))}
            className="h-8 rounded-md border bg-background px-2"
          >
            {[15, 30, 60].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <FullscreenFrame className="h-[480px] rounded-xl border bg-card p-1">
          {model ? (
            <Suspense fallback={<Status text="Loading map…" />}>
              <CorridorMap
                corridor={model.corridor.geometry.coordinates}
                normal={model.normal.geometry.coordinates}
                normalSameRoad={!!model.normal.properties.sameAsCorridor}
                origin={model.origin}
                destination={model.destination}
                originName={sc.originHospital}
                destinationName={sc.destinationHospital}
                passes={model.passes}
                elapsedS={elapsed}
                ambulance={ambulance}
                tileUrl={tileUrl}
                label={`Map of the ${sc.name} green corridor`}
                summary={`${(model.corridor.properties.distanceM / 1000).toFixed(1)} km corridor from ${sc.originHospital} to ${sc.destinationHospital} through ${model.passes.length} held junctions: ${model.passes.map((p) => p.road).join(', ')}.`}
              />
            </Suspense>
          ) : (
            <Status text={failed ? `Route failed to load: ${failed}` : 'Loading route…'} />
          )}
        </FullscreenFrame>
        <div className="space-y-4">
          <Panel title="Viability countdown">
            <ViabilityCountdown
              label={window.label}
              window={window}
              result={via}
              remainingLiveS={remainingLiveS}
            />
          </Panel>
          {model && (
            <Panel title="ETA: normal traffic vs green corridor">
              <EtaComparisonCard eta={model.eta} />
            </Panel>
          )}
        </div>
      </div>

      {model && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Checkpoint timeline">
            <CheckpointTimeline passes={model.passes} elapsedS={elapsed} />
          </Panel>
          <Panel title="Stakeholders">
            <StakeholderPanel
              messages={messages}
              elapsedS={elapsed}
              origin={sc.originHospital}
              destination={sc.destinationHospital}
            />
          </Panel>
          <Panel title="Packaging requirement">
            <PackagingCard cargo={sc.cargo} tempClass={tempClasses.find((t) => t.id === sc.tempClass)} />
          </Panel>
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">
        Route geometry: {route?.properties.source ?? 'loading'}, fetched {route?.properties.fetchedAt ?? '…'}.{' '}
        {organViability.note}
      </p>
    </div>
  );
}

function Status({ text }: { text: string }) {
  return (
    <div className="grid h-full place-items-center text-sm text-muted-foreground" role="status">
      {text}
    </div>
  );
}
