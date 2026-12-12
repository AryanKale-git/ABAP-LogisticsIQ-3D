import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EChart } from '@/components/charts/EChart';
import { Button } from '@/components/ui/button';
import { simulateBullwhip, TIERS } from '@/engine/learn/bullwhip';
import { cn } from '@/lib/utils';

const TIER_COLOR = ['#2cc3b5', '#60a5fa', '#a78bfa', '#f472b6'];
const DEFAULTS = { leadTimeWeeks: 2, overreaction: 0.6, shareInfo: false };

function Slider({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  hint,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  hint: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex justify-between text-sm font-medium">
        {label} <span className="text-primary tabular">{display}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--primary)]"
      />
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

/**
 * Four-tier ordering game. Customers buy a steady ~100 a week (with one small step up in week 9);
 * each tier only sees the orders of the tier below it and over-corrects, so swings grow up the chain.
 */
export function BullwhipSimulator() {
  const [p, setP] = useState(DEFAULTS);
  const r = useMemo(() => simulateBullwhip(p), [p]);
  const maxRatio = Math.max(...r.varianceRatio);
  const option = useMemo(
    () => ({
      grid: { left: 44, right: 12, top: 28, bottom: 32 },
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => Math.round(v).toString() },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      xAxis: { type: 'category', data: r.demand.map((_, w) => `W${w + 1}`), axisLabel: { interval: 7 } },
      yAxis: { type: 'value', name: 'units / week', nameTextStyle: { fontSize: 10 }, min: 0 },
      series: [
        {
          name: 'Customers',
          type: 'line',
          data: r.demand,
          showSymbol: false,
          lineStyle: { width: 2.5, type: 'dashed', color: '#94a3b8' },
          itemStyle: { color: '#94a3b8' },
          z: 5,
        },
        ...TIERS.map((t, i) => ({
          name: t,
          type: 'line',
          data: r.orders[i]!.map((v) => Math.round(v)),
          showSymbol: false,
          lineStyle: { width: 1.8, color: TIER_COLOR[i] },
          itemStyle: { color: TIER_COLOR[i] },
        })),
      ],
    }),
    [r],
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
      <div className="space-y-4">
        <Slider
          id="bw-lead"
          label="Delivery delay"
          value={p.leadTimeWeeks}
          min={1}
          max={6}
          step={1}
          display={`${p.leadTimeWeeks} week${p.leadTimeWeeks > 1 ? 's' : ''}`}
          hint="Weeks between placing an order and receiving it."
          onChange={(v) => setP({ ...p, leadTimeWeeks: v })}
        />
        <Slider
          id="bw-over"
          label="Over-reaction"
          value={p.overreaction}
          min={0.1}
          max={1}
          step={0.05}
          display={p.overreaction < 0.35 ? 'calm' : p.overreaction < 0.7 ? 'nervous' : 'panicky'}
          hint="How hard each business tries to fix a stock shortfall in one go."
          onChange={(v) => setP({ ...p, overreaction: v })}
        />
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={p.shareInfo}
            onChange={(e) => setP({ ...p, shareInfo: e.target.checked })}
            className="mt-1 accent-[var(--primary)]"
          />
          <span>
            <span className="font-medium">Share real sales data</span>
            <span className="block text-xs text-muted-foreground">Every tier sees what customers actually bought, not just the order from the tier below.</span>
          </span>
        </label>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setP(DEFAULTS)}>
          <RotateCcw className="size-3.5" /> Reset
        </Button>
      </div>

      <div className="min-w-0 space-y-4">
        <EChart
          option={option}
          notMerge
          className="h-[280px]"
          label="Bullwhip chart: weekly orders of customers and four supply chain tiers"
          summary={`Customer demand varies little. Order swings grow to ${r.varianceRatio.map((v, i) => `${TIERS[i]} ${v.toFixed(1)} times`).join(', ')} the customer variation.`}
        />
        <div>
          <div className="text-xs font-medium text-muted-foreground uppercase">How much bigger the swings are than customer demand</div>
          <ul className="mt-2 space-y-1.5">
            {TIERS.map((t, i) => {
              const v = r.varianceRatio[i]!;
              return (
                <li key={t} className="grid grid-cols-[90px_minmax(0,1fr)_64px] items-center gap-2 text-sm">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: TIER_COLOR[i] }} aria-hidden="true" />
                    {t}
                  </span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${Math.max(2, (100 * Math.log1p(v)) / Math.log1p(Math.max(maxRatio, 10)))}%`, background: TIER_COLOR[i] }}
                    />
                  </span>
                  <span className={cn('text-right tabular', v > 10 && 'font-semibold')}>{v < 10 ? v.toFixed(1) : Math.round(v)}×</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            1× would mean a tier orders exactly as smoothly as customers buy. Each step up the chain makes the swings bigger, like a whip
            cracking. Shorter delays, calmer ordering and sharing real sales data all tame it. (Bars use a log scale.)
          </p>
        </div>
      </div>
    </div>
  );
}
