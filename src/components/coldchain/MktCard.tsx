import { useMemo, useState } from 'react';
import { EChart, type ChartOption } from '@/components/charts/EChart';
import { arithmeticMean, meanKineticTemperature } from '@/engine/coldchain/mkt';
import { simulateCrtTrip } from '@/engine/coldchain/sensorSim';
import { clockLabel } from '@/hooks/useSimClock';
import { formatTempC } from '@/lib/format';
import { cn } from '@/lib/utils';

const HOURS = 48;

/**
 * Mean kinetic temperature for a controlled-room-temperature (CRT, 20–25 °C) shipment in an
 * ambient truck. Shows why MKT, not the average, is compared with the 25 °C label limit.
 */
export function MktCard() {
  const [climate, setClimate] = useState<'MILD' | 'HOT'>('HOT');
  const [deltaH, setDeltaH] = useState(83.144);
  const readings = useMemo(() => simulateCrtTrip(2026, HOURS, climate), [climate]);
  const temps = readings.map((r) => r.tempC);
  const mkt = meanKineticTemperature(temps, deltaH);
  const mean = arithmeticMean(temps);
  const max = Math.max(...temps);
  const min = Math.min(...temps);
  const stepMin = readings[1]!.t - readings[0]!.t;
  const outsideExc = temps.filter((t) => t < 15 || t > 30).length * stepMin;
  const pass = mkt <= 25 && outsideExc === 0;

  const option = useMemo(
    (): ChartOption => ({
      grid: { left: 44, right: 12, top: 14, bottom: 30 },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v: unknown) => (typeof v === 'number' ? formatTempC(v) : String(v)),
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: HOURS * 60,
        interval: 360,
        axisLabel: { formatter: (v: number) => clockLabel(v) },
      },
      yAxis: {
        type: 'value',
        min: 10,
        max: 36,
        axisLabel: { formatter: (v: number) => `${v}°` },
        splitLine: { lineStyle: { opacity: 0.25 } },
      },
      series: [
        {
          type: 'line',
          name: 'Logger',
          showSymbol: false,
          lineStyle: { width: 1.5, color: '#a78bfa' },
          itemStyle: { color: '#a78bfa' },
          data: readings.map((r) => [r.t, r.tempC]),
          markArea: {
            silent: true,
            data: [
              [{ yAxis: 20, itemStyle: { color: 'rgba(20,184,166,0.12)' } }, { yAxis: 25 }],
              [{ yAxis: 15, itemStyle: { color: 'rgba(148,163,184,0.08)' } }, { yAxis: 30 }],
            ],
          },
          markLine: {
            silent: true,
            symbol: 'none',
            data: [
              {
                yAxis: Math.round(mkt * 10) / 10,
                name: 'MKT',
                lineStyle: { color: pass ? '#14b8a6' : '#ef4444', width: 2 },
              },
              {
                yAxis: Math.round(mean * 10) / 10,
                name: 'Mean',
                lineStyle: { color: '#94a3b8', type: 'dashed' },
                label: { position: 'insideStartBottom', formatter: '{b} {c}°' },
              },
            ],
            label: {
              formatter: (p: { name: string; value: number }) => `${p.name} ${p.value}°`,
              position: 'insideEndTop',
            },
          },
        },
      ],
    }),
    [readings, mkt, mean, pass],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div role="radiogroup" aria-label="Route climate" className="flex rounded-md border p-0.5">
          {(['MILD', 'HOT'] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={climate === c}
              onClick={() => setClimate(c)}
              className={cn(
                'rounded px-2 py-1',
                climate === c ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
              )}
            >
              {c === 'MILD' ? 'Winter route' : 'Summer route'}
            </button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-1.5 text-muted-foreground">
          ΔH
          <input
            type="number"
            step={0.1}
            min={40}
            max={150}
            value={deltaH}
            onChange={(e) => setDeltaH(Number(e.target.value) || 83.144)}
            className="w-20 rounded border bg-background px-1.5 py-0.5 text-foreground tabular"
          />
          kJ/mol
        </label>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat k="MKT" v={formatTempC(mkt, 2)} strong cls={pass ? 'text-primary' : 'text-red-500'} />
        <Stat k="Arithmetic mean" v={formatTempC(mean, 2)} />
        <Stat k="Min / max" v={`${min.toFixed(1)} / ${max.toFixed(1)} °C`} />
        <Stat k="Outside 15–30 °C" v={`${outsideExc} min`} cls={outsideExc ? 'text-amber-500' : ''} />
      </dl>
      <EChart
        option={option}
        className="h-[200px]"
        label="48-hour CRT shipment temperature with MKT and mean"
        summary={`MKT ${mkt.toFixed(2)} °C against a 25 °C limit; arithmetic mean ${mean.toFixed(2)} °C.`}
      />
      <p
        className={cn(
          'rounded-md border p-2 text-xs',
          pass ? 'border-primary/40 bg-primary/10' : 'border-red-500/40 bg-red-500/10',
        )}
      >
        <span className="font-semibold">{pass ? 'Within CRT conditions.' : 'Review needed.'}</span> MKT{' '}
        {pass ? '≤' : '>'} 25 °C
        {outsideExc ? ` and ${outsideExc} min outside the 15–30 °C excursion range` : ''}. MKT sits above the
        plain average because degradation speeds up exponentially with heat (Arrhenius), so warm afternoons
        count for more.
      </p>
    </div>
  );
}

function Stat({ k, v, strong, cls }: { k: string; v: string; strong?: boolean; cls?: string }) {
  return (
    <div className="rounded-lg border p-2">
      <dt className="text-[11px] text-muted-foreground">{k}</dt>
      <dd className={cn('tabular', strong ? 'text-lg font-semibold' : 'text-sm font-medium', cls)}>{v}</dd>
    </div>
  );
}
