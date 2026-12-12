import { useMemo } from 'react';
import { EChart, type ChartOption } from '@/components/charts/EChart';
import { freightTypes, kpiHistory, shipments, vehicles, warehouses } from '@/data';
import type { SkuRow } from '@/engine/inventory';
import { FREIGHT_COLOR } from '@/lib/colors';
import { formatInrCompact } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import type { FreightType, Vehicle } from '@/types/domain';

const TEAL = '#2cc3b5';
const GREY = '#94a3b8';
const freightLabel = new Map(freightTypes.map((f) => [f.id, f.label]));
const KIND_LABEL: Record<Vehicle['kind'], string> = {
  TRUCK: 'Truck',
  VAN: 'Van',
  CONTAINER: 'Container',
  REEFER_TRAILER: 'Reefer trailer',
  MULTI_TEMP_TRAILER: 'Multi-temp trailer',
};
/** Which seed warehouse a freight type ships from (temperature zone). */
const WAREHOUSE_OF: Record<FreightType, string> = {
  GENERAL: 'WH-AMB',
  ECOMMERCE_MULTIDROP: 'WH-AMB',
  FRAGILE_HIGH_VALUE: 'WH-AMB',
  HAZMAT: 'WH-AMB',
  PHARMA: 'WH-COLD',
  CRITICAL_MEDICAL: 'WH-COLD',
  COLD_CHAIN_FOOD: 'WH-FRZ',
};
const monthLabel = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });

export function FillTrendChart() {
  const option = useMemo(
    (): ChartOption => ({
      grid: { left: 40, right: 12, top: 32, bottom: 24 },
      legend: { top: 0, left: 0, itemWidth: 14, textStyle: { fontSize: 11 } },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => `${Number(v).toFixed(1)}%` },
      xAxis: { type: 'category', data: kpiHistory.map((k) => monthLabel(k.month)), boundaryGap: false },
      yAxis: { type: 'value', min: 40, max: 100, axisLabel: { formatter: '{value}%', fontSize: 10 } },
      series: [
        {
          name: 'Smart plan',
          type: 'line',
          smooth: true,
          data: kpiHistory.map((k) => k.avgFillOptimizedPct),
          lineStyle: { color: TEAL, width: 3 },
          itemStyle: { color: TEAL },
          areaStyle: { color: TEAL, opacity: 0.12 },
        },
        {
          name: 'Manual',
          type: 'line',
          smooth: true,
          data: kpiHistory.map((k) => k.avgFillManualPct),
          lineStyle: { color: GREY, width: 2, type: 'dashed' },
          itemStyle: { color: GREY },
        },
      ],
    }),
    [],
  );
  const last = kpiHistory[kpiHistory.length - 1]!;
  return (
    <EChart
      option={option}
      className="h-64"
      label="Average truck fill by month, Smart plan versus manual"
      summary={`Six months of average fill. In ${last.month} Smart plans reached ${last.avgFillOptimizedPct}% against ${last.avgFillManualPct}% for manual planning.`}
    />
  );
}

export function FreightMixDonut() {
  const counts = useMemo(() => {
    const m = new Map<FreightType, number>();
    for (const s of shipments) m.set(s.freightType, (m.get(s.freightType) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, []);
  const option = useMemo(
    (): ChartOption => ({
      tooltip: { trigger: 'item', formatter: '{b}: {c} shipments ({d}%)' },
      legend: { orient: 'vertical', right: 0, top: 'middle', itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      series: [
        {
          type: 'pie',
          radius: ['52%', '78%'],
          center: ['32%', '50%'],
          avoidLabelOverlap: true,
          label: { show: false },
          itemStyle: { borderRadius: 4, borderWidth: 2, borderColor: 'transparent' },
          data: counts.map(([f, n]) => ({ name: freightLabel.get(f) ?? f, value: n, itemStyle: { color: FREIGHT_COLOR[f] } })),
        },
      ],
    }),
    [counts],
  );
  return (
    <EChart
      option={option}
      className="h-64"
      label="Freight-type mix of the 40 seed shipments"
      summary={counts.map(([f, n]) => `${freightLabel.get(f)}: ${n}`).join(', ')}
    />
  );
}

export function FlowSankey() {
  const dark = useAppStore((st) => st.settings.theme) === 'dark';
  const { nodes, links } = useMemo(() => {
    const vById = new Map(vehicles.map((v) => [v.id, v]));
    const whName = new Map(warehouses.map((w) => [w.id, w.name.replace(/ \(.*\)/, '')]));
    const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
    const l1 = new Map<string, number>();
    const l2 = new Map<string, number>();
    for (const s of shipments) {
      const wh = whName.get(WAREHOUSE_OF[s.freightType])!;
      const kind = KIND_LABEL[vById.get(s.vehicleId)?.kind ?? 'TRUCK'];
      add(l1, `${wh}|${kind}`);
      add(l2, `${kind}|${freightLabel.get(s.freightType)}`);
    }
    const names = new Set<string>();
    const links = [...l1, ...l2].map(([k, value]) => {
      const [source, target] = k.split('|') as [string, string];
      names.add(source).add(target);
      return { source, target, value };
    });
    const colorOf = (n: string) => {
      const f = freightTypes.find((x) => x.label === n);
      return f ? FREIGHT_COLOR[f.id] : TEAL;
    };
    return { nodes: [...names].map((name) => ({ name, itemStyle: { color: colorOf(name) } })), links };
  }, []);
  const option = useMemo(
    (): ChartOption => ({
      tooltip: { trigger: 'item' },
      series: [
        {
          type: 'sankey',
          left: 8,
          right: 150,
          top: 8,
          bottom: 8,
          nodeGap: 10,
          emphasis: { focus: 'adjacency' },
          data: nodes,
          links,
          lineStyle: { color: 'gradient', opacity: 0.35, curveness: 0.5 },
          label: { fontSize: 11, color: dark ? '#e2e8f0' : '#0f172a', textBorderWidth: 0 },
        },
      ],
    }),
    [nodes, links, dark],
  );
  return (
    <EChart
      option={option}
      className="h-72"
      label="Flows from warehouse to vehicle type to freight type"
      summary={links.map((l) => `${l.source} to ${l.target}: ${l.value}`).join('; ')}
    />
  );
}

export function ExcursionsByLane() {
  const data = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of shipments) if (s.status === 'EXCURSION') m.set(s.lane, (m.get(s.lane) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => a[1] - b[1] || b[0].localeCompare(a[0]));
  }, []);
  const option = useMemo(
    (): ChartOption => ({
      grid: { left: 150, right: 24, top: 8, bottom: 24 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', minInterval: 1 },
      yAxis: { type: 'category', data: data.map(([l]) => l), axisLabel: { fontSize: 10 } },
      series: [
        {
          name: 'Excursions',
          type: 'bar',
          data: data.map(([, n]) => n),
          itemStyle: { color: '#ef4444', borderRadius: [0, 4, 4, 0] },
          barMaxWidth: 16,
          label: { show: true, position: 'right', fontSize: 10 },
        },
      ],
    }),
    [data],
  );
  return (
    <EChart
      option={option}
      className="h-64"
      label="Temperature excursions by lane"
      summary={data.map(([l, n]) => `${l}: ${n}`).join(', ') || 'No excursions'}
    />
  );
}

export function AbcDistribution({ rows }: { rows: SkuRow[] }) {
  const data = useMemo(() => {
    const total = rows.reduce((a, r) => a + r.consumptionValue, 0) || 1;
    return (['A', 'B', 'C'] as const).map((c) => {
      const rs = rows.filter((r) => r.abc === c);
      return { c, skus: rs.length, share: (rs.reduce((a, r) => a + r.consumptionValue, 0) / total) * 100, value: rs.reduce((a, r) => a + r.consumptionValue, 0) };
    });
  }, [rows]);
  const option = useMemo(
    (): ChartOption => ({
      grid: { left: 36, right: 36, top: 32, bottom: 24 },
      legend: { top: 0, left: 0, itemWidth: 14, textStyle: { fontSize: 11 } },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: data.map((d) => `Class ${d.c}`) },
      yAxis: [
        { type: 'value', name: 'SKUs', minInterval: 1, nameTextStyle: { fontSize: 10 } },
        { type: 'value', name: '% value', max: 100, nameTextStyle: { fontSize: 10 }, splitLine: { show: false } },
      ],
      series: [
        { name: 'SKUs', type: 'bar', data: data.map((d) => d.skus), itemStyle: { color: GREY, borderRadius: [4, 4, 0, 0] }, barMaxWidth: 36 },
        {
          name: 'Share of value',
          type: 'line',
          yAxisIndex: 1,
          data: data.map((d) => Number(d.share.toFixed(1))),
          lineStyle: { color: TEAL, width: 3 },
          itemStyle: { color: TEAL },
          symbolSize: 8,
          tooltip: { valueFormatter: (v: unknown) => `${String(v)}%` },
        },
      ],
    }),
    [data],
  );
  return (
    <EChart
      option={option}
      className="h-64"
      label="ABC distribution of SKUs and consumption value"
      summary={data.map((d) => `Class ${d.c}: ${d.skus} SKUs, ${d.share.toFixed(0)}% of value (${formatInrCompact(d.value)})`).join('; ')}
    />
  );
}
