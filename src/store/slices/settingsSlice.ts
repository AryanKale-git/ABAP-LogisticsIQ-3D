import type { StateCreator } from 'zustand';
import type { Vehicle } from '@/types/domain';
import type { AppState } from '../useAppStore';

export type Theme = 'dark' | 'light';

export interface SettingsState {
  theme: Theme;
  cabColorHex: string;
  tileUrl: string;
  /** User edits to vehicle master data, keyed by vehicle id. */
  vehicleOverrides: Record<string, Partial<Vehicle>>;
  /** Emission factor override (kg CO₂ per litre of diesel), illustrative. */
  dieselCo2KgPerL: number;
}

export interface SettingsSlice {
  settings: SettingsState;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  updateSettings: (patch: Partial<SettingsState>) => void;
  resetSettings: () => void;
}

export const defaultSettings: SettingsState = {
  theme: 'dark',
  cabColorHex: '#F26B1D',
  tileUrl: import.meta.env.VITE_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  vehicleOverrides: {},
  dieselCo2KgPerL: 2.68,
};

export const createSettingsSlice: StateCreator<AppState, [], [], SettingsSlice> = (set) => ({
  settings: defaultSettings,
  setTheme: (theme) => set((s) => ({ settings: { ...s.settings, theme } })),
  toggleTheme: () =>
    set((s) => ({ settings: { ...s.settings, theme: s.settings.theme === 'dark' ? 'light' : 'dark' } })),
  updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  resetSettings: () => set({ settings: defaultSettings }),
});
