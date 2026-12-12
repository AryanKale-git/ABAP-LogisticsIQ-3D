import { useMemo } from 'react';
import { EChart, type ChartOption } from '@/components/charts/EChart';
import type { CompartmentTrace } from '@/engine/coldchain/trip';
import type { DoorEvent } from '@/engine/coldchain/sensorSim';
import { clockLabel } from '@/hooks/useSimClock';
import { formatTempC, formatTempRange } from '@/lib/format';

interface Props {
  trace: CompartmentTrace;
  doors: DoorEvent[];
  now: number;
  durationMin: number;
  color: string;
}

/**
 * Logger trace for one compartment up to the simulated "now": allowed band shaded, door
 * openings in grey, short deviations in amber and confirmed excursions in red.
 */
export function SensorChart({ trace, doors, now, durationMin, color }: Props) {
  const { band, readings, deviations } = trace;
  const visible = useMemo(() => readings.filter((r) => r.t <= now), [readings, now]);
  const last = visible[visible.length - 1];

  const option = useMemo((): ChartOption => {
    const lo = Math.min(band.minC, ...visible.map((r) => r.tempC));
    const hi = Math.max(band.maxC, ...visible.map((r) => r.tempC));
    const pad = Math.max(1, (hi - lo) * 0.15);
    const devs = deviations.filter((d) => d.startMin <= now);
    return {
      grid: { left: 48, right: 16, top: 20, bottom: 36 },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v: unknown) => (typeof v === 'number' ? formatTempC(v) : String(v)),
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: durationMin,
        interval: 120,
        axisLabel: { formatter: (v: number) => clockLabel(v) },
      },
      yAxis: {
        type: 'value',
        min: Math.floor(lo - pad),
        max: Math.ceil(hi + pad),
        axisLabel: { formatter: (v: number) => `${v} °C` },
        splitLine: { lineStyle: { opacity: 0.25 } },
      },
      series: [
        {
          type: 'line',
          name: `Compartment ${trace.compartment.id}`,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2, color },
          itemStyle: { color },
          data: visible.map((r) => [r.t, r.tempC]),
          markArea: {
            silent: true,
            data: [
              [{ yAxis: band.minC, itemStyle: { color: 'rgba(20,184,166,0.10)' } }, { yAxis: band.maxC }],
              ...doors
                .filter((d) => d.startMin <= now)
                .map((d) => [
                  { xAxis: d.startMin, itemStyle: { color: 'rgba(148,163,184,0.22)' } },
                  { xAxis: Math.min(now, d.startMin + d.durationMin) },
                ]),
              ...devs.map((d) => [
                {
                  xAxis: d.startMin,
                  itemStyle: {
                    color:
                      d.excursion && (d.confirmedAtMin ?? Infinity) <= now
                        ? 'rgba(239,68,68,0.22)'
                        : 'rgba(245,158,11,0.22)',
                  },
                },
                { xAxis: Math.min(now, d.endMin + 1) },
              ]),
            ],
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { type: 'dashed', color: '#14b8a6', opacity: 0.7 },
            label: { formatter: (p: { value: number }) => `${p.value} °C`, position: 'insideEndTop' },
            data: [{ yAxis: band.minC }, { yAxis: band.maxC }],
          },
        },
      ],
    };
  }, [visible, band, deviations, doors, now, durationMin, color, trace.compartment.id]);

  const excursions = deviations.filter((d) => d.excursion && (d.confirmedAtMin ?? Infinity) <= now).length;
  return (
    <EChart
      option={option}
      className="h-[280px]"
      label={`Temperature of compartment ${trace.compartment.id}, allowed ${formatTempRange(band.minC, band.maxC)}`}
      summary={`Current reading ${last ? formatTempC(last.tempC) : 'none'} at ${clockLabel(now)}. ${excursions} confirmed excursion(s) so far.`}
    />
  );
}
