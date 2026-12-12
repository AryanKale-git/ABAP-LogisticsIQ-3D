import { useCallback, useMemo, useState } from 'react';
import { hazmatMatrix, items as seedItems, vehicles as seedVehicles } from '@/data';
import { savingsVsBaseline, type FleetResult, type PlanResponse } from '@/engine/packing';
import { useAppStore } from '@/store/useAppStore';
import { usePlanResultStore } from '@/store/usePlanResultStore';
import type { Item, Vehicle } from '@/types/domain';
import { usePackingWorker } from './usePackingWorker';

/**
 * Seed vehicles with the user's Settings overrides applied. The multi-temp trailer uses the
 * compartment layout from the Cold Chain compartment designer.
 */
export function useVehicles(): Vehicle[] {
  const overrides = useAppStore((s) => s.settings.vehicleOverrides);
  const compartments = useAppStore((s) => s.coldchain.compartments);
  return useMemo(
    () =>
      seedVehicles.map((v) => ({
        ...v,
        ...overrides[v.id],
        ...(v.kind === 'MULTI_TEMP_TRAILER' && compartments?.length ? { compartments } : {}),
      })),
    [overrides, compartments],
  );
}

/** Seed catalogue plus CSV-imported custom SKUs. */
export function useCatalogue(): { list: Item[]; map: Map<string, Item> } {
  const custom = useAppStore((s) => s.planner.customItems);
  return useMemo(() => {
    const list = [...seedItems, ...(custom ?? [])];
    return { list, map: new Map(list.map((i) => [i.id, i])) };
  }, [custom]);
}

/**
 * Planner orchestration: builds the packing request from the store, runs it in the worker and
 * keeps the result in the (non-persisted) result store. `stale` is true when the inputs changed
 * after the last plan.
 */
export function usePlanner() {
  const planner = useAppStore((s) => s.planner);
  const vehicles = useVehicles();
  const catalogue = useCatalogue();
  const { plan, running, error } = usePackingWorker();
  const result = usePlanResultStore((s) => s.result);
  const resultKey = usePlanResultStore((s) => s.inputKey);
  const setResult = usePlanResultStore((s) => s.setResult);
  const setMixOptions = usePlanResultStore((s) => s.setMixOptions);
  const [mixRunning, setMixRunning] = useState(false);

  const vehicle = vehicles.find((v) => v.id === planner.vehicleId) ?? vehicles[0]!;
  const inputKey = useMemo(
    () =>
      JSON.stringify([
        planner.lines,
        planner.enabledRules.slice().sort(),
        vehicle,
        (planner.customItems ?? []).map((i) => i.id),
      ]),
    [planner.lines, planner.enabledRules, planner.customItems, vehicle],
  );

  const request = useCallback(
    (extra?: { mixCandidates?: Vehicle[] }) => ({
      lines: planner.lines,
      items: catalogue.list,
      vehicle,
      enabledRules: planner.enabledRules,
      hazmat: hazmatMatrix,
      options: { timeBudgetMs: 1200, seed: 7 },
      ...extra,
    }),
    [planner.lines, planner.enabledRules, catalogue.list, vehicle],
  );

  const generate = useCallback(async () => {
    if (!planner.lines.length) return null;
    const key = inputKey;
    const r = await plan(request());
    if (r) {
      setResult(r, key);
      setMixOptions(null);
    }
    return r;
  }, [plan, request, inputKey, planner.lines.length, setResult, setMixOptions]);

  /** Ranks every vehicle type (and big+small mixes) by total trip cost. */
  const findCheapestMix = useCallback(async () => {
    if (!planner.lines.length) return null;
    setMixRunning(true);
    try {
      const r = await plan(request({ mixCandidates: vehicles }));
      if (r?.mixOptions) {
        setResult(r, inputKey);
        setMixOptions(r.mixOptions.slice(0, 6));
      }
      return r?.mixOptions ?? null;
    } finally {
      setMixRunning(false);
    }
  }, [plan, request, vehicles, inputKey, planner.lines.length, setResult, setMixOptions]);

  /** Shows a ranked mix as the optimized plan, compared with the same manual baseline. */
  const applyMix = useCallback(
    (mix: FleetResult) => {
      if (!result) return;
      const next: PlanResponse = {
        ...result,
        optimized: mix,
        savings: savingsVsBaseline(result.baseline, mix),
      };
      usePlanResultStore.setState({ result: next, active: 0 });
    },
    [result],
  );

  return {
    vehicle,
    vehicles,
    catalogue,
    result,
    stale: !!result && resultKey !== inputKey,
    running: running && !mixRunning,
    mixRunning,
    error,
    generate,
    findCheapestMix,
    applyMix,
  };
}
