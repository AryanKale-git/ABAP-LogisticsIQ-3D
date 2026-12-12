import type { StateCreator } from 'zustand';
import { corridorScenarios } from '@/data';
import type { AppState } from '../useAppStore';

export interface CorridorSlice {
  corridor: { scenarioId: string };
  setCorridorScenario: (scenarioId: string) => void;
}

export const createCorridorSlice: StateCreator<AppState, [], [], CorridorSlice> = (set) => ({
  corridor: { scenarioId: corridorScenarios[0]?.id ?? '' },
  setCorridorScenario: (scenarioId) => set({ corridor: { scenarioId } }),
});
