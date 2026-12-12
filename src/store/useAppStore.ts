import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createColdChainSlice, type ColdChainSlice } from './slices/coldchainSlice';
import { createCorridorSlice, type CorridorSlice } from './slices/corridorSlice';
import { createInventorySlice, type InventorySlice } from './slices/inventorySlice';
import { createPlannerSlice, type PlannerSlice } from './slices/plannerSlice';
import { createSettingsSlice, type SettingsSlice } from './slices/settingsSlice';

export type AppState = SettingsSlice & PlannerSlice & InventorySlice & ColdChainSlice & CorridorSlice;

export const STORE_KEY = 'loadlens-store';

export const useAppStore = create<AppState>()(
  persist(
    (...a) => ({
      ...createSettingsSlice(...a),
      ...createPlannerSlice(...a),
      ...createInventorySlice(...a),
      ...createColdChainSlice(...a),
      ...createCorridorSlice(...a),
    }),
    {
      name: STORE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Deep-merge slices so fields added in later versions get their defaults.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        return {
          ...current,
          settings: { ...current.settings, ...p.settings },
          planner: { ...current.planner, ...p.planner },
          coldchain: { ...current.coldchain, ...p.coldchain },
          corridor: { ...current.corridor, ...p.corridor },
          inventory: { ...current.inventory, ...p.inventory },
        };
      },
      // Persist user choices only; derived data and transient UI stay out of storage.
      partialize: (s) => ({
        settings: s.settings,
        planner: s.planner,
        coldchain: s.coldchain,
        corridor: s.corridor,
        inventory: s.inventory,
      }),
    },
  ),
);
