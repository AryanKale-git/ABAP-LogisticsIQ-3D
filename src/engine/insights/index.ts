/**
 * Smart insights: rule- and statistics-based observations across shipments, sensors, inventory
 * and KPI history. Deterministic and explainable; nothing here is machine learning.
 */
import { tripCostInr } from '@/engine/emissions/co2';
import type { SkuRow } from '@/engine/inventory';
import type { FreightType, KpiMonth, Shipment, Vehicle } from '@/types/domain';
import { detectAnomalies } from './anomaly';

export * from './anomaly';

export type InsightKind =
  | 'CONSOLIDATION'
  | 'LOW_FILL'
  | 'EXCURSION_LANE'
  | 'SENSOR'
  | 'REORDER'
  | 'EXPIRY'
  | 'TREND';
export type InsightSeverity = 'danger' | 'warning' | 'info' | 'ok';

export interface Insight {
  id: string;
  kind: InsightKind;
  severity: InsightSeverity;
  text: string;
  /** App route where the user can act on it. */
  route: string;
  /** Money at stake, when there is a clear figure. */
  valueInr?: number;
}

const RANK: Record<InsightSeverity, number> = { danger: 0, warning: 1, info: 2, ok: 3 };
const ROAD_FACTOR = 1.25;

/** Great-circle distance × a road factor (km). */
export function roadKm(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)) * ROAD_FACTOR;
}

/** Freight that may share a trailer: same temperature regime, hazmat only with hazmat. */
const GROUP: Record<FreightType, string> = {
  GENERAL: 'dry',
  ECOMMERCE_MULTIDROP: 'dry',
  FRAGILE_HIGH_VALUE: 'dry',
  HAZMAT: 'hazmat',
  PHARMA: 'cold',
  CRITICAL_MEDICAL: 'critical',
  COLD_CHAIN_FOOD: 'frozen',
};

/**
 * Pairs of shipments that have not left yet, leave from the same city, can share a trailer and
 * together fit in the larger vehicle (≤ 95 % fill). Saving = the trip cost of the smaller one.
 */
export function consolidationInsights(shipments: Shipment[], vehicles: Vehicle[]): Insight[] {
  const vol = (v: Vehicle) => v.innerLengthM * v.innerWidthM * v.innerHeightM;
  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const open = shipments.filter((s) => (s.status === 'PLANNED' || s.status === 'LOADING') && !s.greenCorridor);
  const out: Insight[] = [];
  const used = new Set<string>();
  for (let i = 0; i < open.length; i++)
    for (let j = i + 1; j < open.length; j++) {
      const a = open[i]!;
      const b = open[j]!;
      if (used.has(a.id) || used.has(b.id)) continue;
      if (a.origin !== b.origin || GROUP[a.freightType] !== GROUP[b.freightType]) continue;
      const va = byId.get(a.vehicleId);
      const vb = byId.get(b.vehicleId);
      if (!va || !vb) continue;
      const [big, small, smallShip] = vol(va) >= vol(vb) ? [va, vb, b] : [vb, va, a];
      const combined = (a.fillPct * vol(va) + b.fillPct * vol(vb)) / vol(big);
      if (combined > 95) continue;
      const saved = Math.round(
        tripCostInr(roadKm(smallShip.originLatLng, smallShip.destLatLng), small.costPerKmInr, small.fixedTripCostInr),
      );
      used.add(a.id).add(b.id);
      out.push({
        id: `consolidate-${a.id}-${b.id}`,
        kind: 'CONSOLIDATION',
        severity: 'info',
        text: `Shipments ${a.id} and ${b.id} both leave ${a.origin} and together fill ${Math.round(combined)}% of one ${big.name}. Consolidating saves about ₹${saved.toLocaleString('en-IN')}.`,
        route: '/planner',
        valueInr: saved,
      });
    }
  return out;
}

/** Fill-rate history (by departure) checked with EWMA + z-score for unusually low loads. */
export function fillAnomalyInsights(shipments: Shipment[]): Insight[] {
  const seq = shipments.filter((s) => !s.greenCorridor).sort((a, b) => a.departure.localeCompare(b.departure));
  const fills = seq.map((s) => s.fillPct);
  return detectAnomalies(fills, { lambda: 0.15, threshold: 2, warmup: 8 })
    .filter((a) => a.z < 0)
    .map((a) => {
      const s = seq[a.index]!;
      return {
        id: `fill-${s.id}`,
        kind: 'LOW_FILL' as const,
        severity: 'warning' as const,
        text: `${s.id} (${s.lane}) left at ${Math.round(s.fillPct)}% fill, well below the recent average of ${Math.round(a.expected)}% (z = ${a.z.toFixed(1)}). Check whether it could have been combined.`,
        route: '/planner',
      };
    });
}

export function excursionLaneInsights(shipments: Shipment[]): Insight[] {
  const lanes = new Map<string, Shipment[]>();
  for (const s of shipments) if (s.status === 'EXCURSION') lanes.set(s.lane, [...(lanes.get(s.lane) ?? []), s]);
  return [...lanes.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, 2)
    .map(([lane, list]) => ({
      id: `exc-${lane}`,
      kind: 'EXCURSION_LANE' as const,
      severity: 'danger' as const,
      text: `Temperature excursion on ${lane} (${list.map((s) => s.id).join(', ')}). Quarantine the affected units and review the reefer log before release.`,
      route: '/cold-chain',
    }));
}

export interface SensorStream {
  label: string;
  /** Minute-by-minute temperatures. */
  tempsC: number[];
  /** Minutes at which the doors were opened. */
  doorsMin: number[];
  /** Simulated "now" (minute index). */
  nowMin: number;
}

/** Door activity and EWMA anomalies in the last hour of each logger stream. */
export function sensorInsights(streams: SensorStream[]): Insight[] {
  const out: Insight[] = [];
  for (const s of streams) {
    const from = Math.max(0, s.nowMin - 60);
    const doors = s.doorsMin.filter((d) => d >= from && d <= s.nowMin).length;
    const anomalies = detectAnomalies(s.tempsC.slice(0, s.nowMin + 1), { lambda: 0.1, threshold: 3.5, warmup: 30, minSigma: 0.05 })
      .filter((a) => a.index >= from).length;
    if (doors >= 2 || anomalies >= 3)
      out.push({
        id: `sensor-${s.label}`,
        kind: 'SENSOR',
        severity: 'warning',
        text: `${s.label} excursion risk rising (${[
          doors ? `${doors} door-open event${doors === 1 ? '' : 's'}` : '',
          anomalies ? `${anomalies} unusual reading${anomalies === 1 ? '' : 's'}` : '',
        ]
          .filter(Boolean)
          .join(' and ')} in the last hour). Keep door times short at the next stops.`,
        route: '/cold-chain',
      });
  }
  return out;
}

export function inventoryInsights(rows: SkuRow[]): Insight[] {
  const out: Insight[] = [];
  const soon = rows
    .filter((r) => r.status !== 'OK')
    .sort((a, b) => (a.daysToReorder ?? 99) - (b.daysToReorder ?? 99) || b.consumptionValue - a.consumptionValue);
  for (const r of soon.slice(0, 3))
    out.push({
      id: `reorder-${r.item.id}`,
      kind: 'REORDER',
      severity: r.status === 'REORDER_NOW' ? 'danger' : 'warning',
      text:
        r.status === 'REORDER_NOW'
          ? `SKU ${r.item.sku} is at its reorder point. Order about ${Math.round(r.suggestedOrder)} units now (lead time ${r.leadTimeDays} days).`
          : `SKU ${r.item.sku} will hit its reorder point in ${r.daysToReorder} day${r.daysToReorder === 1 ? '' : 's'}.`,
      route: '/inventory',
    });
  const risk = rows.filter((r) => r.expiryRiskQty > 0).sort((a, b) => b.expiryRiskQty * b.item.valueInr - a.expiryRiskQty * a.item.valueInr)[0];
  if (risk)
    out.push({
      id: `expiry-${risk.item.id}`,
      kind: 'EXPIRY',
      severity: 'warning',
      text: `About ${risk.expiryRiskQty} units of ${risk.item.sku} will expire before use at the current rate. Ship them first or rebalance to another site.`,
      route: '/inventory',
      valueInr: Math.round(risk.expiryRiskQty * risk.item.valueInr),
    });
  return out;
}

export function trendInsights(history: KpiMonth[]): Insight[] {
  const [prev, last] = history.slice(-2);
  if (!prev || !last) return [];
  const out: Insight[] = [];
  const gap = last.avgFillOptimizedPct - last.avgFillManualPct;
  const month = new Date(`${last.month}-01T00:00:00Z`).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  out.push({
    id: 'trend-fill',
    kind: 'TREND',
    severity: 'ok',
    text: `Smart load plans averaged ${last.avgFillOptimizedPct.toFixed(1)}% fill in ${month}, ${gap.toFixed(1)} points above manual planning, saving ${last.trucksSaved} trucks.`,
    route: '/planner',
    valueInr: last.freightSavedInr,
  });
  const d = last.excursions - prev.excursions;
  if (d !== 0)
    out.push({
      id: 'trend-exc',
      kind: 'TREND',
      severity: d > 0 ? 'warning' : 'ok',
      text: `Cold-chain excursions ${d > 0 ? 'rose' : 'fell'} from ${prev.excursions} to ${last.excursions} month on month.`,
      route: '/cold-chain',
    });
  return out;
}

export interface InsightInputs {
  shipments: Shipment[];
  vehicles: Vehicle[];
  kpiHistory: KpiMonth[];
  inventory: SkuRow[];
  sensors: SensorStream[];
}

export function buildInsights(i: InsightInputs): Insight[] {
  return [
    ...excursionLaneInsights(i.shipments),
    ...inventoryInsights(i.inventory),
    ...sensorInsights(i.sensors),
    ...consolidationInsights(i.shipments, i.vehicles),
    ...fillAnomalyInsights(i.shipments),
    ...trendInsights(i.kpiHistory),
  ].sort((a, b) => RANK[a.severity] - RANK[b.severity]);
}
