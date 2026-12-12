import { motion } from 'framer-motion';
import { Leaf, PackageCheck, ShieldCheck, Siren, Timer, TrendingUp, Truck } from 'lucide-react';
import { lazy, Suspense, type ReactNode } from 'react';
import { FullscreenFrame } from '@/components/ui/FullscreenButton';
import {
  AbcDistribution,
  ExcursionsByLane,
  FillTrendChart,
  FlowSankey,
  FreightMixDonut,
} from '@/components/dashboard/DashboardCharts';
import { InsightsPanel } from '@/components/dashboard/InsightsPanel';
import { KpiCard } from '@/components/ui/KpiCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge, type Status } from '@/components/ui/StatusBadge';
import { kpiHistory, shipments } from '@/data';
import { useInsights } from '@/hooks/useInsights';
import { useInventoryModel } from '@/hooks/useInventory';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatInrCompact, formatNumber, formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { ShipmentStatus } from '@/types/domain';

const ShipmentMap = lazy(() => import('@/components/dashboard/ShipmentMap'));

const pct = (v: number) => formatPct(v);
const int = (v: number) => formatNumber(Math.round(v));

const STATUS: Record<ShipmentStatus, { s: Status; label: string }> = {
  IN_TRANSIT: { s: 'info', label: 'In transit' },
  LOADING: { s: 'pending', label: 'Loading' },
  PLANNED: { s: 'pending', label: 'Planned' },
  DELIVERED: { s: 'ok', label: 'Delivered' },
  DELAYED: { s: 'warning', label: 'Delayed' },
  EXCURSION: { s: 'danger', label: 'Excursion' },
};

function Panel({
  title,
  children,
  className,
  index,
  aside,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  index: number;
  aside?: ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.section
      initial={reduced ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25 + index * 0.08, duration: 0.45, ease: 'easeOut' }}
      className={cn('rounded-xl border bg-card p-4', className)}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </motion.section>
  );
}

export default function DashboardPage() {
  const latest = kpiHistory[kpiHistory.length - 1]!;
  const insights = useInsights();
  const { rows } = useInventoryModel();
  const tileUrl = useAppStore((s) => s.settings.tileUrl);
  const reduced = useReducedMotion();

  const cards = [
    {
      label: 'Avg truck fill (Smart plan)',
      value: latest.avgFillOptimizedPct,
      format: pct,
      icon: TrendingUp,
      hint: `Manual baseline ${formatPct(latest.avgFillManualPct)}`,
    },
    { label: 'Trucks saved this month', value: latest.trucksSaved, format: int, icon: Truck },
    { label: 'Freight saved', value: latest.freightSavedInr, format: formatInrCompact, icon: PackageCheck },
    { label: 'CO₂ avoided (kg)', value: latest.co2AvoidedKg, format: int, icon: Leaf },
    { label: 'Cold-chain compliance', value: latest.coldChainCompliancePct, format: pct, icon: ShieldCheck },
    { label: 'OTIF', value: latest.otifPct, format: pct, icon: Timer },
    { label: 'Critical shipments on time', value: latest.criticalOnTimePct, format: pct, icon: Siren },
  ];
  const byStatus = (Object.keys(STATUS) as ShipmentStatus[]).map((st) => ({
    st,
    n: shipments.filter((s) => s.status === st).length,
  }));
  const corridor = shipments.filter((s) => s.greenCorridor).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Mission control"
        description={`Network KPIs for ${new Date(`${latest.month}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })} (seed data), live shipments and Smart insights.`}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c, i) => (
          <KpiCard key={c.label} index={i} {...c} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Truck fill: Smart plan vs manual" className="lg:col-span-2" index={0}>
          <FillTrendChart />
        </Panel>
        <Panel
          title="Smart insights"
          className="lg:row-span-2"
          index={1}
          aside={<span className="text-[11px] text-muted-foreground">Rules + statistics, not AI</span>}
        >
          <div className="max-h-[620px] overflow-auto pr-1">
            <InsightsPanel insights={insights} />
          </div>
        </Panel>
        <Panel
          title="Live shipments (simulated)"
          className="lg:col-span-2"
          index={2}
          aside={
            <span className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <Legend color="#2cc3b5" label="In transit" />
              <Legend color="#f59e0b" label="Delayed" />
              <Legend color="#ef4444" label="Excursion" />
              <Legend color="#4ade80" label={`Green corridor (${corridor})`} />
            </span>
          }
        >
          <FullscreenFrame className="h-[380px]">
            <Suspense fallback={<div className="grid h-full place-items-center text-sm text-muted-foreground">Loading map…</div>}>
              <ShipmentMap tileUrl={tileUrl} reducedMotion={reduced} />
            </Suspense>
          </FullscreenFrame>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Shipments by status">
            {byStatus.map(({ st, n }) => (
              <li key={st}>
                <StatusBadge status={STATUS[st].s}>
                  {STATUS[st].label} <span className="tabular">{n}</span>
                </StatusBadge>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Flows: warehouse → vehicle → freight type" className="lg:col-span-2" index={3}>
          <FlowSankey />
        </Panel>
        <Panel title="Freight-type mix" index={4}>
          <FreightMixDonut />
        </Panel>
        <Panel title="Excursions by lane" index={5}>
          <ExcursionsByLane />
        </Panel>
        <Panel title="ABC distribution" index={6}>
          <AbcDistribution rows={rows} />
        </Panel>
        <Panel title="Month on month" index={7}>
          <MonthOnMonth />
        </Panel>
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />
      {label}
    </span>
  );
}

function MonthOnMonth() {
  const [prev, last] = kpiHistory.slice(-2) as [(typeof kpiHistory)[number], (typeof kpiHistory)[number]];
  const rowsData: [string, number, number, (v: number) => string, boolean][] = [
    ['Smart fill', prev.avgFillOptimizedPct, last.avgFillOptimizedPct, pct, true],
    ['Trucks saved', prev.trucksSaved, last.trucksSaved, int, true],
    ['Freight saved', prev.freightSavedInr, last.freightSavedInr, formatInrCompact, true],
    ['OTIF', prev.otifPct, last.otifPct, pct, true],
    ['Excursions', prev.excursions, last.excursions, int, false],
  ];
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">Key figures this month compared with last month</caption>
      <thead className="text-muted-foreground">
        <tr className="[&>th]:py-1 [&>th]:font-medium">
          <th scope="col" className="text-left">
            Metric
          </th>
          <th scope="col" className="text-right">
            Last month
          </th>
          <th scope="col" className="text-right">
            This month
          </th>
        </tr>
      </thead>
      <tbody>
        {rowsData.map(([k, a, b, f, upIsGood]) => {
          const better = upIsGood ? b >= a : b <= a;
          return (
            <tr key={k} className="border-t [&>td]:py-1.5">
              <td>{k}</td>
              <td className="text-right text-muted-foreground tabular">{f(a)}</td>
              <td className={cn('text-right font-semibold tabular', better ? 'text-success' : 'text-warning')}>
                {f(b)} <span aria-label={better ? 'improved' : 'worse'}>{b === a ? '=' : b > a ? '▲' : '▼'}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
