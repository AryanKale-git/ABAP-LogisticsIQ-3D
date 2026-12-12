import type { FleetResult, PlanResponse } from '@/engine/packing';
import type { Item, OrderLine } from '@/types/domain';
import { toCsv } from './csv';

export interface ExportContext {
  result: PlanResponse;
  items: Map<string, Item>;
  lines: OrderLine[];
  freightType: string;
  generatedAt: Date;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** One row per placed box, across every vehicle of the optimized fleet, in load order. */
export function placementsCsv({ result, items, lines }: ExportContext): string {
  const stop = new Map(lines.map((l) => [l.itemId, l.dropStop]));
  const rows: unknown[][] = [];
  result.optimized.plans.forEach((p, vi) => {
    const v = result.optimized.vehicles[vi]!;
    for (const pl of [...p.placements].sort((a, b) => a.loadStep - b.loadStep)) {
      const it = items.get(pl.itemId);
      rows.push([
        vi + 1,
        v.id,
        pl.loadStep,
        it?.sku ?? pl.itemId,
        it?.name ?? '',
        pl.instance,
        r3(pl.x),
        r3(pl.y),
        r3(pl.z),
        r3(pl.l),
        r3(pl.w),
        r3(pl.h),
        it?.weightKg ?? '',
        it?.tempClass ?? '',
        stop.get(pl.itemId) ?? '',
        pl.compartmentId ?? '',
      ]);
    }
  });
  return toCsv(
    [
      'vehicle_no',
      'vehicle_id',
      'load_step',
      'sku',
      'name',
      'instance',
      'x_m',
      'y_m',
      'z_m',
      'length_m',
      'width_m',
      'height_m',
      'weight_kg',
      'temp_class',
      'drop_stop',
      'compartment',
    ],
    rows,
  );
}

const fleetSummary = (f: FleetResult) => ({
  label: f.label,
  vehicles: f.vehicles.map((v) => v.id),
  totalCostInr: f.totalCostInr,
  totalCo2Kg: f.totalCo2Kg,
  avgVolumeFillPct: f.avgVolumeFillPct,
  avgWeightFillPct: f.avgWeightFillPct,
  loadedValueInr: f.loadedValueInr,
  loadedUnits: f.loadedUnits,
  unplaced: f.unplaced,
});

/** Full plan as JSON: inputs, optimized plans with placements, baseline summary and savings. */
export function planJson({ result, lines, freightType, generatedAt }: ExportContext): string {
  return JSON.stringify(
    {
      schema: 'loadlens-plan/1',
      generatedAt: generatedAt.toISOString(),
      disclaimer:
        'Educational demo. Values are illustrative and configurable; not for clinical or regulatory use.',
      freightType,
      lines,
      optimized: { ...fleetSummary(result.optimized), plans: result.optimized.plans },
      baseline: fleetSummary(result.baseline),
      savings: result.savings,
      runtimeMs: result.runtimeMs,
    },
    null,
    2,
  );
}

export const exportBaseName = (vehicleId: string, d: Date) =>
  `loadlens-plan-${vehicleId.toLowerCase()}-${d.toISOString().slice(0, 16).replace(/[:T]/g, '')}`;
