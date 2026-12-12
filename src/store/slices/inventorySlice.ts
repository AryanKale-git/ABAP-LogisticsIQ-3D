import type { StateCreator } from 'zustand';
import type { AppState } from '../useAppStore';

export type BinColorMode = 'STOCK' | 'EXPIRY' | 'TEMP';

export interface DraftLine {
  itemId: string;
  qty: number;
}

/** Persisted inventory choices. */
export interface InventoryState {
  serviceLevel: number;
  /** Outbound shipment being built from stock; sent to the Load Planner on demand. */
  draft: DraftLine[];
  binColor: BinColorMode;
}

export interface InventorySlice {
  inventory: InventoryState;
  inventoryUi: { warehouseId: string | 'ALL'; selectedItemId: string | null; selectedBin: string | null };
  setInventoryWarehouse: (warehouseId: string | 'ALL') => void;
  selectInventoryItem: (itemId: string | null) => void;
  selectBin: (bin: string | null) => void;
  setServiceLevel: (serviceLevel: number) => void;
  setBinColor: (binColor: BinColorMode) => void;
  addToDraft: (itemId: string, qty: number) => void;
  setDraftQty: (itemId: string, qty: number) => void;
  removeFromDraft: (itemId: string) => void;
  clearDraft: () => void;
}

export const defaultInventory: InventoryState = { serviceLevel: 0.95, draft: [], binColor: 'STOCK' };

export const createInventorySlice: StateCreator<AppState, [], [], InventorySlice> = (set) => ({
  inventory: defaultInventory,
  inventoryUi: { warehouseId: 'ALL', selectedItemId: null, selectedBin: null },
  setInventoryWarehouse: (warehouseId) =>
    set((s) => ({ inventoryUi: { ...s.inventoryUi, warehouseId, selectedBin: null } })),
  selectInventoryItem: (selectedItemId) =>
    set((s) => ({ inventoryUi: { ...s.inventoryUi, selectedItemId } })),
  selectBin: (selectedBin) => set((s) => ({ inventoryUi: { ...s.inventoryUi, selectedBin } })),
  setServiceLevel: (serviceLevel) => set((s) => ({ inventory: { ...s.inventory, serviceLevel } })),
  setBinColor: (binColor) => set((s) => ({ inventory: { ...s.inventory, binColor } })),
  addToDraft: (itemId, qty) =>
    set((s) => {
      const draft = s.inventory.draft;
      const has = draft.some((l) => l.itemId === itemId);
      return {
        inventory: {
          ...s.inventory,
          draft: has
            ? draft.map((l) => (l.itemId === itemId ? { ...l, qty: l.qty + qty } : l))
            : [...draft, { itemId, qty }],
        },
      };
    }),
  setDraftQty: (itemId, qty) =>
    set((s) => ({
      inventory: {
        ...s.inventory,
        draft: s.inventory.draft.map((l) => (l.itemId === itemId ? { ...l, qty: Math.max(1, qty) } : l)),
      },
    })),
  removeFromDraft: (itemId) =>
    set((s) => ({ inventory: { ...s.inventory, draft: s.inventory.draft.filter((l) => l.itemId !== itemId) } })),
  clearDraft: () => set((s) => ({ inventory: { ...s.inventory, draft: [] } })),
});
