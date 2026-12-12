import { create } from 'zustand';

/** Demo-mode tour state (not persisted). */
interface DemoState {
  running: boolean;
  index: number;
  paused: boolean;
  start: () => void;
  stop: () => void;
  go: (index: number) => void;
  togglePause: () => void;
}

export const useDemoStore = create<DemoState>((set) => ({
  running: false,
  index: 0,
  paused: false,
  start: () => set({ running: true, index: 0, paused: false }),
  stop: () => set({ running: false, paused: false }),
  go: (index) => set({ index, paused: false }),
  togglePause: () => set((s) => ({ paused: !s.paused })),
}));
