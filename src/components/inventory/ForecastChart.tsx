import { useMemo } from 'react';
import { EChart, type ChartOption } from '@/components/charts/EChart';
import type { SkuRow } from '@/engine/inventory';
import { formatNumber } from '@/lib/format';

const TEAL = '#2cc3b5';
const GREY = '#94a3b8';
const AMBER = '#f59e0b';
const HISTORY_DAYS = 56;

const dayLabel = (d: number) => (d === 0 ? 'Today' : d > 0 ? `+${d}` : String(d));

/**
 * Demand history (last 8 weeks), the model's one-step fit and the 28-day forecast with an
 * approximate 95 % band (± 1.96 σ of the fit residuals).
 */
export function ForecastChart({ row }: { row: SkuRow }) {
  const option = useMemo((): ChartOption => {
    const h = row.history.slice(-HISTORY_DAYS);
    const fitted = row.fc.fit.fitted.slice(-HISTORY_DAYS);
    const f = row.fc.forecast;
    const days = [...h.map((_, i) => i - h.length + 1), ...f.map((_, i) => i + 1)];
    const pad = (arr: (number | null)[], before: number, after: number) => [
      ...Array<null>(before).fill(null),
      ...arr,
      ...Array<null>(after).fill(null),
    ];
    const band = 1.96 * row.fc.sigma;
    // Join forecast to the last actual so the line is continuous.
    const fcLine = pad([h[h.length - 1]!, ...f], h.length - 1, 0);
    const lower = pad(f.map((v) => Math.max(0, v - band)), h.length, 0);
    const width = pad(
      f.map((v) => v + band - Math.max(0, v - band)),
      h.length,
      0,
    );
    return {
      grid: { left: 44, right: 12, top: 28, bottom: 28 },
      legend: { top: 0, right: 0, itemWidth: 14, textStyle: { fontSize: 11 }, data: ['Actual', 'Model fit', 'Forecast'] },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v: unknown) => (typeof v === 'number' ? formatNumber(v, 1) : '-'),
      },
      xAxis: {
        type: 'category',
        data: days.map(dayLabel),
        axisLabel: { interval: 6, fontSize: 10 },
        boundaryGap: false,
      },
      yAxis: { type: 'value', name: 'units/day', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10 } },
      series: [
        { name: 'band-lo', type: 'line', data: lower, stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, tooltip: { show: false } },
        {
          name: 'band',
          type: 'line',
          data: width,
          stack: 'band',
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { color: TEAL, opacity: 0.15 },
          tooltip: { show: false },
        },
        { name: 'Actual', type: 'bar', data: pad(h, 0, f.length), itemStyle: { color: GREY, opacity: 0.55 }, barWidth: '60%' },
        { name: 'Model fit', type: 'line', data: pad(fitted, 0, f.length), symbol: 'none', lineStyle: { color: TEAL, width: 1, opacity: 0.6 }, itemStyle: { color: TEAL } },
        {
          name: 'Forecast',
          type: 'line',
          data: fcLine,
          symbol: 'none',
          lineStyle: { color: TEAL, width: 2.5, type: 'dashed' },
          itemStyle: { color: TEAL },
          markLine: {
            silent: true,
            symbol: 'none',
            label: { formatter: 'Today', fontSize: 10 },
            lineStyle: { color: GREY, type: 'dotted' },
            data: [{ xAxis: h.length - 1 }],
          },
        },
      ],
    };
  }, [row]);

  const mean = row.avgDaily;
  return (
    <EChart
      option={option}
      notMerge
      className="h-60"
      label={`Demand forecast for ${row.item.sku}`}
      summary={`${row.item.sku}: about ${formatNumber(mean, 1)} units a day forecast for the next 4 weeks, with a band of plus or minus ${formatNumber(1.96 * row.fc.sigma, 1)} units.`}
    />
  );
}

/** Projected stock if nothing is ordered: on-hand minus cumulative forecast, against ROP and SS. */
export function StockProjection({ row }: { row: SkuRow }) {
  const option = useMemo((): ChartOption => {
    const proj = [row.onHand];
    for (const v of row.fc.forecast) proj.push(Math.max(0, proj[proj.length - 1]! - v));
    return {
      grid: { left: 44, right: 64, top: 16, bottom: 28 },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => (typeof v === 'number' ? formatNumber(v) : '-') },
      xAxis: { type: 'category', data: proj.map((_, i) => dayLabel(i)), axisLabel: { interval: 6, fontSize: 10 }, boundaryGap: false },
      yAxis: { type: 'value', name: 'units', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10 } },
      series: [
        {
          name: 'Projected stock',
          type: 'line',
          data: proj,
          symbol: 'none',
          lineStyle: { color: TEAL, width: 2 },
          itemStyle: { color: TEAL },
          areaStyle: { color: TEAL, opacity: 0.12 },
          markLine: {
            silent: true,
            symbol: 'none',
            data: [
              { yAxis: row.reorderPoint, name: 'ROP', lineStyle: { color: AMBER, type: 'dashed' }, label: { formatter: 'ROP', color: AMBER, fontSize: 10 } },
              { yAxis: row.safetyStock, name: 'SS', lineStyle: { color: GREY, type: 'dotted' }, label: { formatter: 'Safety', fontSize: 10 } },
            ],
          },
        },
      ],
    };
  }, [row]);
  return (
    <EChart
      option={option}
      notMerge
      className="h-40"
      label={`Projected stock for ${row.item.sku}`}
      summary={`Stock of ${formatNumber(row.onHand)} units against a reorder point of ${formatNumber(row.reorderPoint)} and safety stock of ${formatNumber(row.safetyStock)}.`}
    />
  );
}
