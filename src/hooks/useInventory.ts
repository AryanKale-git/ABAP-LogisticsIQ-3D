import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { demandHistory, freightTypes, inventory, items, meta } from '@/data';
import { buildInventoryModel, type SkuRow } from '@/engine/inventory';
import { useAppStore } from '@/store/useAppStore';
import { usePlanResultStore } from '@/store/usePlanResultStore';
import type { FreightType } from '@/types/domain';

/** "Today" for the inventory view: the seed reference date, so the demo is reproducible. */
export const INVENTORY_TODAY = meta.referenceDate;

export function useInventoryModel(): { rows: SkuRow[]; byId: Map<string, SkuRow> } {
  const serviceLevel = useAppStore((s) => s.inventory.serviceLevel);
  return useMemo(() => {
    const rows = buildInventoryModel(items, inventory, demandHistory, { today: INVENTORY_TODAY, serviceLevel });
    return { rows, byId: new Map(rows.map((r) => [r.item.id, r])) };
  }, [serviceLevel]);
}

const WAREHOUSE_FREIGHT: Record<string, FreightType> = {
  'WH-AMB': 'GENERAL',
  'WH-COLD': 'PHARMA',
  'WH-FRZ': 'COLD_CHAIN_FOOD',
};

/** Freight type for a draft: the most common one among its SKUs (ties: first seen). */
export function draftFreightType(rows: SkuRow[]): FreightType {
  const count = new Map<FreightType, number>();
  for (const r of rows) {
    const f = r.item.freightType ?? WAREHOUSE_FREIGHT[r.warehouseId] ?? 'GENERAL';
    count.set(f, (count.get(f) ?? 0) + 1);
  }
  let best: FreightType = 'GENERAL';
  let n = 0;
  for (const [f, c] of count) if (c > n) [best, n] = [f, c];
  return freightTypes.some((f) => f.id === best) ? best : 'GENERAL';
}

/** Sends the inventory draft to the Load Planner (replacing its lines) and opens it. */
export function useCreateShipment() {
  const navigate = useNavigate();
  const setFreightType = useAppStore((s) => s.setFreightType);
  const importLines = useAppStore((s) => s.importLines);
  return (rows: SkuRow[], qtyOf: (itemId: string) => number) => {
    if (!rows.length) return;
    setFreightType(draftFreightType(rows));
    importLines(
      rows.map((r) => ({ itemId: r.item.id, qty: qtyOf(r.item.id), dropStop: 1 })),
      [],
      true,
    );
    // Drop the old result so the planner generates a fresh plan on arrival.
    usePlanResultStore.getState().clear();
    void navigate('/planner');
  };
}
