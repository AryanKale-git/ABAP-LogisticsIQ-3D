/**
 * Typed access to the generated seed data. Regenerate the JSON with `npm run seed`.
 */
import type {
  CorridorScenario,
  DemandHistory,
  FreightTypeDef,
  InventoryRecord,
  Item,
  KpiMonth,
  Scenario,
  Shipment,
  TempClass,
  Vehicle,
  Warehouse,
} from '@/types/domain';
import corridorScenariosJson from './corridorScenarios.json';
import demandHistoryJson from './demandHistory.json';
import freightTypesJson from './freightTypes.json';
import hazmatMatrixJson from './hazmatMatrix.json';
import inventoryJson from './inventory.json';
import itemsJson from './items.json';
import kpiHistoryJson from './kpiHistory.json';
import metaJson from './meta.json';
import organViabilityJson from './organViability.json';
import scenariosJson from './scenarios.json';
import shipmentsJson from './shipments.json';
import tempClassesJson from './tempClasses.json';
import vehiclesJson from './vehicles.json';
import warehousesJson from './warehouses.json';

export interface BloodComponent {
  id: string;
  label: string;
  minC: number;
  maxC: number;
  note: string;
}

export interface HazmatRule {
  a: string;
  b: string;
  minSeparationM: number | null;
  reason: string;
}

export interface HazmatMatrix {
  note: string;
  classes: string[];
  rules: HazmatRule[];
  uprightClasses: string[];
}

export interface OrganViability {
  note: string;
  organs: CargoWindow[];
  /** Non-organ corridor cargo; the window is the container's validated hold time. */
  otherCargo: CargoWindow[];
}

export interface CargoWindow {
  id: string;
  label: string;
  minHours: number;
  maxHours: number;
}

export const meta = metaJson as { seed: number; referenceDate: string; generatedBy: string };
export const tempClasses = tempClassesJson.classes as TempClass[];
export const bloodComponents = tempClassesJson.bloodComponents as BloodComponent[];
export const tempClassNote = tempClassesJson.note;
export const vehicles = vehiclesJson as Vehicle[];
export const hazmatMatrix = hazmatMatrixJson as HazmatMatrix;
export const freightTypes = freightTypesJson as FreightTypeDef[];
export const items = itemsJson as Item[];
export const warehouses = warehousesJson as Warehouse[];
export const inventory = inventoryJson as InventoryRecord[];
export const demandHistory = demandHistoryJson as DemandHistory[];
export const shipments = shipmentsJson as Shipment[];
export const kpiHistory = kpiHistoryJson as KpiMonth[];
export const scenarios = scenariosJson as Scenario[];
export const corridorScenarios = corridorScenariosJson as CorridorScenario[];
export const organViability = organViabilityJson as OrganViability;
