import { create } from 'zustand';
import type { FleetResult, PlanResponse } from '@/engine/packing';

/**
 * Latest packing result. Not persisted: plans are derived data and are recomputed on demand.
 * `inputKey` records which planner inputs produced the result, so the UI can flag a stale plan.
 */
interface PlanResultState {
  result: PlanResponse | null;
  inputKey: string | null;
  /** Index of the vehicle shown in 3D when the fleet has more than one. */
  active: number;
  mixOptions: FleetResult[] | null;
  setResult: (result: PlanResponse, inputKey: string) => void;
  setActive: (active: number) => void;
  setMixOptions: (mix: FleetResult[] | null) => void;
  clear: () => void;
}

export const usePlanResultStore = create<PlanResultState>()((set) => ({
  result: null,
  inputKey: null,
  active: 0,
  mixOptions: null,
  setResult: (result, inputKey) => set({ result, inputKey, active: 0 }),
  setActive: (active) => set({ active }),
  setMixOptions: (mixOptions) => set({ mixOptions }),
  clear: () => set({ result: null, inputKey: null, active: 0, mixOptions: null }),
}));
