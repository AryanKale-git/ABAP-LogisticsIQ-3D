import { Eye, EyeOff, Loader2, Play, RefreshCw } from 'lucide-react';
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FullscreenButton } from '@/components/ui/FullscreenButton';
import type { OverlayFlags } from '@/components/three/PlanViewer';
import { tempClasses } from '@/data';
import type { PlanResponse } from '@/engine/packing';
import { useLoadPlayer } from '@/hooks/useLoadPlayer';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { usePlanResultStore } from '@/store/usePlanResultStore';
import type { Item, OrderLine, TempClassId } from '@/types/domain';
import { LoadSequencePlayer } from './LoadSequencePlayer';

const PlanViewer = lazy(() => import('@/components/three/PlanViewer'));

const OVERLAYS = [
  ['cog', 'COG'],
  ['axles', 'Axle loads'],
  ['temp', 'Temp zones'],
  ['loadLine', 'Load line'],
] as const;

interface Props {
  result: PlanResponse | null;
  items: Map<string, Item>;
  lines: OrderLine[];
  running: boolean;
  stale: boolean;
  error: string | null;
  onGenerate: () => void;
}

/** Centre column: vehicle tabs, the 3D plan, overlay toggles and the load-sequence player. */
export function PlanStage({ result, items, lines, running, stale, error, onGenerate }: Props) {
  const xray = useAppStore((s) => s.planner.xray);
  const setXray = useAppStore((s) => s.setXray);
  const cabColor = useAppStore((s) => s.settings.cabColorHex);
  const dark = useAppStore((s) => s.settings.theme) === 'dark';
  const active = usePlanResultStore((s) => s.active);
  const setActive = usePlanResultStore((s) => s.setActive);
  const inputKey = usePlanResultStore((s) => s.inputKey);
  const reducedMotion = useReducedMotion();
  const [overlays, setOverlays] = useState<OverlayFlags>({
    cog: true,
    axles: true,
    temp: true,
    loadLine: true,
  });
  const [replay, setReplay] = useState(0);

  const fleet = result?.optimized;
  const idx = fleet && active < fleet.plans.length ? active : 0;
  const plan = fleet?.plans[idx];
  const vehicle = fleet?.vehicles[idx];
  const placements = useMemo(() => plan?.placements ?? [], [plan]);
  const player = useLoadPlayer(placements.length, plan, reducedMotion);

  const tempClass = useMemo(() => {
    const counts = new Map<TempClassId, number>();
    for (const p of placements) {
      const tc = items.get(p.itemId)?.tempClass;
      if (tc) counts.set(tc, (counts.get(tc) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  }, [placements, items]);
  const tc = tempClasses.find((t) => t.id === tempClass);
  const setPointC = tc ? Math.round((tc.minC + tc.maxC) / 2) : 5;
  const dropStops = useMemo(() => new Map(lines.map((l) => [l.itemId, l.dropStop])), [lines]);

  const current = player.step > 0 ? placements.find((p) => p.loadStep === player.step) : undefined;
  const k = plan?.kpis;
  const summary =
    plan && vehicle && k
      ? `${placements.length} boxes in ${vehicle.name}. Volume fill ${formatPct(k.volumeFillPct)}, weight fill ${formatPct(
          k.weightFillPct,
        )}. Centre of gravity ${k.cogXM.toFixed(2)} m from the front wall. ${plan.warnings.length} warnings. Showing ${player.step} of ${placements.length} load steps.`
      : 'No plan yet.';

  const root = useRef<HTMLDivElement>(null);
  return (
    <div ref={root} className="fs-root overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b p-2">
        {fleet && fleet.plans.length > 1 ? (
          <div role="tablist" aria-label="Vehicles in this plan" className="flex flex-wrap gap-1">
            {fleet.vehicles.map((v, i) => (
              <button
                key={i}
                role="tab"
                type="button"
                aria-selected={i === idx}
                onClick={() => setActive(i)}
                className={cn(
                  'rounded-md border px-2 py-1 text-xs',
                  i === idx
                    ? 'border-primary bg-accent/60 font-medium'
                    : 'text-muted-foreground hover:bg-accent/40',
                )}
              >
                {i + 1}. {v.name}
              </button>
            ))}
          </div>
        ) : (
          <span className="px-1 text-xs font-medium">{vehicle?.name ?? 'Plan'}</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {stale && !running && (
            <span
              className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-600 dark:text-amber-400"
              role="status"
            >
              Inputs changed
            </span>
          )}
          <Button size="sm" onClick={onGenerate} disabled={running || !lines.length}>
            {running ? <Loader2 className="animate-spin" /> : result ? <RefreshCw /> : <Play />}
            {running ? 'Planning…' : result ? 'Re-plan' : 'Generate plan'}
          </Button>
        </div>
      </div>

      <div className="relative h-[clamp(320px,52vh,560px)] bg-muted/30" data-plan-canvas data-fs-grow>
        <FullscreenButton target={root} className="absolute top-2 right-2 z-10" />
        {plan && vehicle ? (
          <Suspense fallback={<Fallback text="Loading 3D view…" />}>
            <PlanViewer
              vehicle={vehicle}
              placements={placements}
              items={items}
              step={player.step}
              animSeconds={Math.min(0.5, player.stepMs / 1000)}
              xray={xray}
              overlays={overlays}
              cabColor={cabColor}
              dark={dark}
              driveKey={`${inputKey}|${fleet?.label}|${idx}|${replay}`}
              reducedMotion={reducedMotion}
              tempClass={tempClass}
              setPointC={setPointC}
              compartments={vehicle.compartments}
              dropStopOf={(p) => dropStops.get(p.itemId)}
              summary={summary}
            />
          </Suspense>
        ) : (
          <Fallback
            text={
              error
                ? `Packing failed: ${error}`
                : running
                  ? 'Running the Smart packer…'
                  : lines.length
                    ? 'Press Generate plan to pack this load.'
                    : 'Add items to start planning.'
            }
          />
        )}
        {running && plan && (
          <div className="absolute inset-0 flex items-start justify-end p-3" aria-hidden="true">
            <span className="rounded-md bg-background/85 px-2 py-1 text-xs shadow">Re-planning…</span>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t p-3">
        {plan && vehicle && (
          <LoadSequencePlayer
            player={player}
            current={current}
            item={current ? items.get(current.itemId) : undefined}
            vehicle={vehicle}
            onReplayDrive={() => setReplay((r) => r + 1)}
          />
        )}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="View options">
          <Button
            size="sm"
            variant={xray ? 'default' : 'outline'}
            onClick={() => setXray(!xray)}
            aria-pressed={xray}
          >
            {xray ? <Eye /> : <EyeOff />} X-ray
          </Button>
          {OVERLAYS.map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={overlays[key] ? 'secondary' : 'ghost'}
              aria-pressed={overlays[key]}
              onClick={() => setOverlays((o) => ({ ...o, [key]: !o[key] }))}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Fallback({ text }: { text: string }) {
  return (
    <div
      className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground"
      role="status"
    >
      {text}
    </div>
  );
}
