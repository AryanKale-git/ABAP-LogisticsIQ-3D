import type { StateCreator } from 'zustand';
import { freightTypes, scenarios } from '@/data';
import type { FreightType, Item, OrderLine } from '@/types/domain';
import type { AppState } from '../useAppStore';

export interface PlannerState {
  freightType: FreightType;
  vehicleId: string;
  scenarioId: string | null;
  lines: OrderLine[];
  enabledRules: string[];
  xray: boolean;
  /** SKUs added by CSV import that are not in the seed catalogue. */
  customItems: Item[];
}

export interface PlannerSlice {
  planner: PlannerState;
  setFreightType: (freightType: FreightType) => void;
  setVehicle: (vehicleId: string) => void;
  setLines: (lines: OrderLine[]) => void;
  addLine: (line: OrderLine) => void;
  removeLine: (index: number) => void;
  loadScenario: (scenarioId: string) => void;
  toggleRule: (ruleId: string) => void;
  setXray: (xray: boolean) => void;
  updateLine: (index: number, patch: Partial<OrderLine>) => void;
  resetRules: () => void;
  importLines: (lines: OrderLine[], customItems: Item[], replace: boolean) => void;
}

const defaultScenario = scenarios[0]!;
const defaultFreight = freightTypes.find((f) => f.id === defaultScenario.freightType)!;

export const defaultPlanner: PlannerState = {
  freightType: defaultScenario.freightType,
  vehicleId: defaultScenario.vehicleId,
  scenarioId: defaultScenario.id,
  lines: defaultScenario.lines,
  enabledRules: defaultFreight.rules,
  xray: true,
  customItems: [],
};

export const createPlannerSlice: StateCreator<AppState, [], [], PlannerSlice> = (set) => ({
  planner: defaultPlanner,
  setFreightType: (freightType) =>
    set((s) => {
      const def = freightTypes.find((f) => f.id === freightType);
      if (!def) return s;
      return {
        planner: { ...s.planner, freightType, vehicleId: def.defaultVehicleId, enabledRules: def.rules },
      };
    }),
  setVehicle: (vehicleId) => set((s) => ({ planner: { ...s.planner, vehicleId } })),
  setLines: (lines) => set((s) => ({ planner: { ...s.planner, lines, scenarioId: null } })),
  addLine: (line) =>
    set((s) => ({ planner: { ...s.planner, lines: [...s.planner.lines, line], scenarioId: null } })),
  removeLine: (index) =>
    set((s) => ({
      planner: { ...s.planner, lines: s.planner.lines.filter((_, i) => i !== index), scenarioId: null },
    })),
  loadScenario: (scenarioId) =>
    set((s) => {
      const sc = scenarios.find((x) => x.id === scenarioId);
      if (!sc) return s;
      const def = freightTypes.find((f) => f.id === sc.freightType);
      return {
        planner: {
          ...s.planner,
          scenarioId,
          freightType: sc.freightType,
          vehicleId: sc.vehicleId,
          lines: sc.lines,
          enabledRules: def?.rules ?? s.planner.enabledRules,
        },
      };
    }),
  toggleRule: (ruleId) =>
    set((s) => {
      const on = s.planner.enabledRules.includes(ruleId);
      return {
        planner: {
          ...s.planner,
          enabledRules: on
            ? s.planner.enabledRules.filter((r) => r !== ruleId)
            : [...s.planner.enabledRules, ruleId],
        },
      };
    }),
  setXray: (xray) => set((s) => ({ planner: { ...s.planner, xray } })),
  updateLine: (index, patch) =>
    set((s) => ({
      planner: {
        ...s.planner,
        scenarioId: null,
        lines: s.planner.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)),
      },
    })),
  resetRules: () =>
    set((s) => ({
      planner: {
        ...s.planner,
        enabledRules:
          freightTypes.find((f) => f.id === s.planner.freightType)?.rules ?? s.planner.enabledRules,
      },
    })),
  importLines: (lines, customItems, replace) =>
    set((s) => {
      const known = new Map((s.planner.customItems ?? []).map((i) => [i.id, i]));
      for (const i of customItems) known.set(i.id, i);
      return {
        planner: {
          ...s.planner,
          scenarioId: null,
          customItems: [...known.values()],
          lines: replace ? lines : [...s.planner.lines, ...lines],
        },
      };
    }),
});
