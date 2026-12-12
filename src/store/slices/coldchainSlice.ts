import type { StateCreator } from 'zustand';
import { vehicles } from '@/data';
import type { Compartment } from '@/types/domain';
import type { AppState } from '../useAppStore';

/** Good Distribution Practice record for one shipment (illustrative fields). */
export interface GdpRecord {
  preCooled: boolean;
  loggerActive: boolean;
  sensorCalibrated: boolean;
  sealNumber: string;
  dispatchTempC: number | null;
  receiptTempC: number | null;
  excursionReportFiled: boolean;
}

export const emptyGdp: GdpRecord = {
  preCooled: false,
  loggerActive: false,
  sensorCalibrated: false,
  sealNumber: '',
  dispatchTempC: null,
  receiptTempC: null,
  excursionReportFiled: false,
};

export interface ColdChainState {
  /** Editable compartment layout for the multi-temp trailer. */
  compartments: Compartment[];
  reeferFailure: boolean;
  excursionMinutes: number;
  /** Shipment shown in the monitor. */
  shipmentId: string | null;
  gdp: Record<string, GdpRecord>;
}

export interface ColdChainSlice {
  coldchain: ColdChainState;
  setCompartments: (compartments: Compartment[]) => void;
  resetCompartments: () => void;
  setReeferFailure: (on: boolean) => void;
  setExcursionMinutes: (minutes: number) => void;
  setColdShipment: (id: string) => void;
  updateGdp: (shipmentId: string, patch: Partial<GdpRecord>) => void;
}

const multiTemp = vehicles.find((v) => v.kind === 'MULTI_TEMP_TRAILER');
export const defaultCompartments: Compartment[] = multiTemp?.compartments ?? [];

export const createColdChainSlice: StateCreator<AppState, [], [], ColdChainSlice> = (set) => ({
  coldchain: {
    compartments: defaultCompartments,
    reeferFailure: false,
    excursionMinutes: 30,
    shipmentId: null,
    gdp: {},
  },
  setCompartments: (compartments) => set((s) => ({ coldchain: { ...s.coldchain, compartments } })),
  resetCompartments: () => set((s) => ({ coldchain: { ...s.coldchain, compartments: defaultCompartments } })),
  setReeferFailure: (reeferFailure) => set((s) => ({ coldchain: { ...s.coldchain, reeferFailure } })),
  setExcursionMinutes: (excursionMinutes) =>
    set((s) => ({ coldchain: { ...s.coldchain, excursionMinutes } })),
  setColdShipment: (shipmentId) => set((s) => ({ coldchain: { ...s.coldchain, shipmentId } })),
  updateGdp: (shipmentId, patch) =>
    set((s) => ({
      coldchain: {
        ...s.coldchain,
        gdp: { ...s.coldchain.gdp, [shipmentId]: { ...emptyGdp, ...s.coldchain.gdp[shipmentId], ...patch } },
      },
    })),
});
