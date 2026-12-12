import { motion } from 'framer-motion';
import { useState } from 'react';
import { vehicles } from '@/data';
import { cubeOrWeigh } from '@/engine/learn/cubeWeigh';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const TRUCK = vehicles.find((v) => v.id === 'TRUCK_32FT') ?? vehicles[0]!;
const VOLUME = TRUCK.innerLengthM * TRUCK.innerWidthM * TRUCK.innerHeightM;

const PRESETS = [
  { name: 'Potato crisps', d: 60 },
  { name: 'Clothing', d: 160 },
  { name: 'Biscuits', d: 280 },
  { name: 'Detergent', d: 520 },
  { name: 'Bottled water', d: 850 },
  { name: 'Cement bags', d: 1400 },
];

// Slider is logarithmic so light and dense goods both get room: 30 … 1600 kg/m³.
const MIN = Math.log(30);
const MAX = Math.log(1600);
const toD = (t: number) => Math.round(Math.exp(MIN + (t / 100) * (MAX - MIN)));
const toT = (d: number) => (100 * (Math.log(d) - MIN)) / (MAX - MIN);

function Meter({ label, pct, active }: { label: string; pct: number; active: boolean }) {
  const reduced = useReducedMotion();
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className={cn(active && 'font-semibold')}>{label}</span>
        <span className="tabular">{pct.toFixed(0)}%</span>
      </div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-muted" role="presentation">
        <motion.div
          className={cn('h-full rounded-full', active ? 'bg-primary' : 'bg-muted-foreground/50')}
          animate={{ width: `${Math.min(100, pct)}%` }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 140, damping: 20 }}
        />
      </div>
    </div>
  );
}

/** Slide the density of the goods and watch which limit a 32 ft truck hits first: space or weight. */
export function CubeVsWeigh() {
  const [density, setDensity] = useState(280);
  const r = cubeOrWeigh(VOLUME, TRUCK.maxPayloadKg, density);
  const cube = r.limit === 'CUBE';
  const fillW = Math.min(100, r.volumeFillPct);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <label className="block text-sm font-medium" htmlFor="density">
          How heavy is one cubic metre of the goods? <span className="text-primary tabular">{formatNumber(density)} kg/m³</span>
        </label>
        <input
          id="density"
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={toT(density)}
          onChange={(e) => setDensity(toD(Number(e.target.value)))}
          className="w-full accent-[var(--primary)]"
          aria-valuetext={`${density} kilograms per cubic metre`}
        />
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => setDensity(p.d)}
              className={cn(
                'rounded-full border px-2.5 py-1 text-xs',
                density === p.d ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted',
              )}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="space-y-3 pt-1">
          <Meter label="Space used" pct={r.volumeFillPct} active={cube} />
          <Meter label="Weight limit used" pct={r.weightFillPct} active={!cube} />
        </div>
      </div>

      <div className="space-y-3">
        <svg viewBox="0 0 320 130" className="w-full" role="img" aria-label={`Side view of the truck: ${fillW.toFixed(0)}% of the space is filled.`}>
          {/* Cab (orange is reserved for the truck cab) */}
          <rect x="8" y="46" width="52" height="58" rx="8" fill="#F26B1D" />
          <rect x="16" y="54" width="28" height="22" rx="3" fill="#eef6fc" opacity="0.85" />
          {/* Cargo box */}
          <rect x="66" y="14" width="246" height="90" rx="4" className="fill-muted/50 stroke-muted-foreground" strokeWidth="2" />
          <motion.rect
            x="68"
            y="16"
            height="86"
            rx="2"
            className="fill-primary/70"
            animate={{ width: (242 * fillW) / 100 }}
            transition={{ type: 'spring', stiffness: 140, damping: 20 }}
          />
          {[40, 100, 260].map((x) => (
            <circle key={x} cx={x} cy="110" r="13" className="fill-foreground/80 stroke-background" strokeWidth="3" />
          ))}
        </svg>
        <div className={cn('rounded-lg border p-3 text-sm', cube ? 'border-primary/50 bg-primary/5' : 'border-border bg-muted/40')} aria-live="polite">
          <div className="font-semibold">{cube ? 'Cube-out: the space runs out first' : 'Weigh-out: the weight limit is reached first'}</div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {cube
              ? `Light goods. The ${TRUCK.name} is full by space at about ${formatNumber(Math.round(r.loadKg))} kg, far below its ${formatNumber(TRUCK.maxPayloadKg)} kg limit. Better stacking or a bigger truck helps; a heavier truck does not.`
              : `Dense goods. The truck reaches its ${formatNumber(TRUCK.maxPayloadKg)} kg limit with only ${r.volumeFillPct.toFixed(0)}% of the space used. The empty space cannot be used, so mix in light goods or spread the weight over the axles.`}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Break-even for this truck: about <span className="tabular">{formatNumber(Math.round(r.breakEvenKgM3))} kg/m³</span> (assuming{' '}
            {Math.round(100 * (r.usableVolM3 / VOLUME))}% of the space is usable).
          </p>
        </div>
      </div>
    </div>
  );
}
