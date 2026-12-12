/** Side panels of the Green Corridor page. Every status has text, not just colour. */
import { motion } from 'framer-motion';
import { Ambulance, Building2, CheckCircle2, Hospital, Package, TrafficCone } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CheckpointPass, EtaComparison } from '@/engine/corridor/eta';
import type { CorridorMessage, Stakeholder } from '@/engine/corridor/messages';
import { STAKEHOLDER_LABEL } from '@/engine/corridor/messages';
import type { ViabilityResult } from '@/engine/corridor/viability';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatMmss as mmss, formatTempRange } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CorridorCargo, TempClass } from '@/types/domain';

const minLabel = (s: number) => `${Math.round(s / 60)} min`;

export function EtaComparisonCard({ eta }: { eta: EtaComparison }) {
  const max = Math.max(eta.normalS, eta.corridorS);
  const rows = [
    { k: 'Normal traffic', v: eta.normalS, km: eta.normalDistanceM, cls: 'bg-slate-400' },
    { k: 'Green corridor', v: eta.corridorS, km: eta.corridorDistanceM, cls: 'bg-corridor' },
  ];
  return (
    <div className="space-y-3">
      <p className="text-3xl font-semibold tabular text-corridor">
        {minLabel(eta.savedS)} <span className="text-sm font-normal text-muted-foreground">saved</span>
      </p>
      <ul className="space-y-2 text-xs">
        {rows.map((r) => (
          <li key={r.k}>
            <div className="flex justify-between">
              <span>{r.k}</span>
              <span className="font-semibold tabular">
                {minLabel(r.v)} · {(r.km / 1000).toFixed(1)} km
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className={cn('h-full rounded-full', r.cls)} style={{ width: `${(r.v / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-muted-foreground">
        Per-segment model: router free-flow time × congestion for the time of day, plus red-light waits at about {eta.signals}{' '}
        signalised junctions. In the corridor, traffic and signals are held. Illustrative.
      </p>
    </div>
  );
}

const STATUS_CLS: Record<ViabilityResult['status'], string> = {
  COMFORTABLE: 'text-corridor',
  TIGHT: 'text-amber-500',
  AT_RISK: 'text-red-500',
  EXCEEDED: 'text-red-500',
};

export function ViabilityCountdown({
  label,
  window,
  result,
  remainingLiveS,
}: {
  label: string;
  window: { minHours: number; maxHours: number };
  result: ViabilityResult;
  /** Live remaining time to the shortest window at the simulated moment. */
  remainingLiveS: number;
}) {
  const reduced = useReducedMotion();
  const lo = window.minHours * 3600;
  const pct = Math.max(0, Math.min(1, remainingLiveS / lo));
  const R = 44;
  const C = 2 * Math.PI * R;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 110 110" className="size-28 shrink-0 -rotate-90" aria-hidden="true">
        <circle cx={55} cy={55} r={R} className="fill-none stroke-muted" strokeWidth={10} />
        <motion.circle
          cx={55}
          cy={55}
          r={R}
          fill="none"
          strokeWidth={10}
          strokeLinecap="round"
          className={cn(pct > 0.25 ? 'stroke-corridor' : pct > 0 ? 'stroke-amber-500' : 'stroke-red-500')}
          strokeDasharray={C}
          initial={false}
          animate={{ strokeDashoffset: C * (1 - pct) }}
          transition={reduced ? { duration: 0 } : { duration: 0.4 }}
        />
      </svg>
      <div className="min-w-0 space-y-1 text-xs">
        <p className="text-muted-foreground">
          {label}: window {window.minHours}–{window.maxHours} h (illustrative)
        </p>
        <p className="text-2xl font-semibold tabular" aria-live="off">
          {mmss(remainingLiveS)}
        </p>
        <p className="text-muted-foreground">left to the shortest window, right now</p>
        <p className={cn('font-medium', STATUS_CLS[result.status])} role="status">
          At handover: {result.text} ({mmss(Math.abs(result.marginMin * 60))}{' '}
          {result.marginMin >= 0 ? 'spare' : 'over'})
        </p>
      </div>
    </div>
  );
}

export function CheckpointTimeline({ passes, elapsedS }: { passes: CheckpointPass[]; elapsedS: number }) {
  return (
    <ol className="relative space-y-3 border-l border-border pl-5 text-xs" aria-label="Junction checkpoints">
      {passes.map((p) => {
        const passed = elapsedS >= p.actualS;
        const delta = p.actualS - p.plannedS;
        return (
          <li key={p.id} className="relative">
            <span
              className={cn(
                'absolute -left-[27px] top-0.5 grid size-3.5 place-items-center rounded-full border-2 border-background',
                passed ? 'bg-corridor' : p.signalsHeld ? 'bg-muted-foreground/50' : 'bg-amber-500',
              )}
              aria-hidden="true"
            />
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="font-medium">
                {p.id} · {p.road}
              </span>
              <span className="tabular text-muted-foreground">
                plan {mmss(p.plannedS)} · {passed ? `actual ${mmss(p.actualS)}` : 'pending'}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap gap-2 text-[11px]">
              <span className={cn(p.signalsHeld ? 'text-corridor' : 'text-amber-500')}>
                {p.signalsHeld ? 'Signals held' : 'Held late (traffic clearing)'}
              </span>
              {passed && (
                <span className={cn('tabular', delta > 30 ? 'text-amber-500' : 'text-muted-foreground')}>
                  {delta >= 0 ? '+' : '−'}
                  {mmss(Math.abs(delta))} vs plan
                </span>
              )}
              <span className="text-muted-foreground tabular">{(p.distanceM / 1000).toFixed(1)} km</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const ICONS: Record<Stakeholder, typeof Hospital> = {
  SENDING: Building2,
  RECEIVING: Hospital,
  TRAFFIC: TrafficCone,
  CREW: Ambulance,
};

export function StakeholderPanel({
  messages,
  elapsedS,
  origin,
  destination,
}: {
  messages: CorridorMessage[];
  elapsedS: number;
  origin: string;
  destination: string;
}) {
  const shown = messages.filter((m) => m.t <= elapsedS).reverse();
  const who: [Stakeholder, string][] = [
    ['SENDING', origin],
    ['RECEIVING', destination],
    ['TRAFFIC', 'City traffic control room'],
    ['CREW', 'Ambulance crew + pilot vehicle'],
  ];
  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-2 text-[11px]">
        {who.map(([k, name]) => {
          const Icon = ICONS[k];
          return (
            <li key={k} className="flex items-start gap-1.5 rounded-md border p-1.5">
              <Icon className="mt-px size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                <span className="block font-medium">{STAKEHOLDER_LABEL[k]}</span>
                <span className="text-muted-foreground">{name}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <ol
        className="max-h-[300px] space-y-1.5 overflow-auto pr-1 text-xs"
        aria-label="Simulated message log"
        aria-live="polite"
      >
        {shown.map((m, i) => {
          const Icon = ICONS[m.from];
          return (
            <li key={`${m.t}-${i}`} className="flex gap-2 rounded-md bg-muted/40 p-2">
              <Icon className="mt-px size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="flex-1">
                <span className="font-medium">{STAKEHOLDER_LABEL[m.from]}:</span> {m.text}
              </span>
              <time className="shrink-0 tabular text-muted-foreground">
                {m.t < 0 ? `T−${mmss(-m.t)}` : `T+${mmss(m.t)}`}
              </time>
            </li>
          );
        })}
      </ol>
      <p className="text-[11px] text-muted-foreground">Simulated log. No real messages are sent.</p>
    </div>
  );
}

const PACKAGING: Record<CorridorCargo, { title: string; points: string[] }> = {
  HEART: {
    title: 'Validated organ transport container',
    points: [
      'Cold static storage as set by the retrieval team',
      'Sealed, labelled, chain-of-custody form',
      'Temperature logger inside the box',
    ],
  },
  LUNGS: {
    title: 'Validated organ transport container',
    points: [
      'Cold storage as set by the retrieval team',
      'Sealed, labelled, chain-of-custody form',
      'Temperature logger inside the box',
    ],
  },
  LIVER: {
    title: 'Validated organ transport container',
    points: [
      'Cold static storage as set by the retrieval team',
      'Sealed, labelled, chain-of-custody form',
      'Temperature logger inside the box',
    ],
  },
  PANCREAS: {
    title: 'Validated organ transport container',
    points: [
      'Cold storage as set by the retrieval team',
      'Sealed and labelled',
      'Temperature logger inside the box',
    ],
  },
  KIDNEY: {
    title: 'Validated organ transport container',
    points: [
      'Cold storage as set by the retrieval team',
      'Sealed and labelled',
      'Temperature logger inside the box',
    ],
  },
  BLOOD_UNITS: {
    title: 'Validated blood cooler',
    points: [
      'Red cells 2–6 °C; platelets travel separately at 20–24 °C',
      'Pre-conditioned coolant packs',
      'Logger or indicator per cooler',
    ],
  },
  EMERGENCY_DRUGS: {
    title: 'Insulated pharma shipper',
    points: ['Pack-out validated for the trip length', 'Logger started at packing', 'Tamper-evident seal'],
  },
  OXYGEN: {
    title: 'Secured cylinder rack',
    points: [
      'Cylinders upright and strapped',
      'Valve caps fitted',
      'No ignition sources (UN 1072, class 2.2)',
    ],
  },
};

export function PackagingCard({ cargo, tempClass }: { cargo: CorridorCargo; tempClass?: TempClass }) {
  const p = PACKAGING[cargo];
  return (
    <div className="space-y-2 text-xs">
      <p className="flex items-center gap-2 font-medium">
        <Package className="size-4 text-primary" aria-hidden="true" /> {p.title}
      </p>
      <ul className="space-y-1">
        {p.points.map((x) => (
          <li key={x} className="flex gap-1.5">
            <CheckCircle2 className="mt-px size-3.5 shrink-0 text-corridor" aria-hidden="true" />
            {x}
          </li>
        ))}
      </ul>
      {tempClass && (
        <p className="rounded-md bg-muted/50 p-2">
          Cold-chain class: <span className="font-medium">{tempClass.label}</span> (
          {formatTempRange(tempClass.minC, tempClass.maxC)}
          ).{' '}
          <Link to="/cold-chain" className="text-primary underline underline-offset-2">
            See Cold Chain
          </Link>
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">
        Illustrative; the clinical team&apos;s protocol decides.
      </p>
    </div>
  );
}
