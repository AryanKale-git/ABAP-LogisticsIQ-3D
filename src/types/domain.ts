/**
 * LoadLens 3D domain model (spec §5) plus supporting master-data types.
 * Units: metres, kilograms, INR, °C. Coordinates for packing: x = length (0 = front wall),
 * y = width, z = height (0 = floor).
 */

export type TempClassId =
  | 'AMBIENT'
  | 'CRT'
  | 'COOL'
  | 'CHILLED_FOOD'
  | 'REFRIGERATED'
  | 'FROZEN_PHARMA'
  | 'FROZEN_FOOD'
  | 'ULTRA_LOW'
  | 'CRYOGENIC';

export type FreightType =
  | 'GENERAL'
  | 'ECOMMERCE_MULTIDROP'
  | 'PHARMA'
  | 'CRITICAL_MEDICAL'
  | 'COLD_CHAIN_FOOD'
  | 'FRAGILE_HIGH_VALUE'
  | 'HAZMAT';

export type Rotation = 'XY' | 'YX' | 'ALL';
export type Priority = 'NORMAL' | 'HIGH' | 'CRITICAL';

/** SKU master. Maps to SAP MARA / MARM. */
export interface Item {
  id: string;
  sku: string;
  name: string;
  /** MARA-LAENG */
  lengthM: number;
  /** MARA-BREIT */
  widthM: number;
  /** MARA-HOEHE */
  heightM: number;
  /** MARA-BRGEW */
  weightKg: number;
  stackable: boolean;
  /** Crush limit: maximum weight that may rest on top of this item. */
  maxLoadOnTopKg: number;
  fragile: boolean;
  thisSideUp: boolean;
  allowedRotations: Rotation[];
  tempClass: TempClassId;
  /** UN hazard class, e.g. '2.2', '3', '5.1'. */
  hazmatClass?: string;
  valueInr: number;
  priority: Priority;
  colorHex?: string;
  /** Not in spec §5: lets the UI group SKUs by freight type. */
  freightType?: FreightType;
  /** Not in spec §5: packaging kind used for icons and labels. */
  packaging?: PackagingKind;
}

export type PackagingKind =
  | 'PALLET'
  | 'CARTON'
  | 'VACCINE_SHIPPER'
  | 'ORGAN_BOX'
  | 'CYLINDER'
  | 'FROZEN_CARTON'
  | 'ELECTRONICS'
  | 'DRUM'
  | 'TOTE';

/** Delivery line. Maps to SAP LIKP / LIPS. */
export interface OrderLine {
  itemId: string;
  qty: number;
  dropStop: number;
}

export type VehicleKind = 'TRUCK' | 'CONTAINER' | 'REEFER_TRAILER' | 'MULTI_TEMP_TRAILER' | 'VAN';

/** Which procedural 3D model represents the vehicle (Phase 3). */
export type VehicleModelId =
  | 'CURTAINSIDE'
  | 'REEFER'
  | 'MULTI_TEMP'
  | 'CONTAINER_20'
  | 'CONTAINER_40'
  | 'CONTAINER_40HC'
  | 'INDIAN_32FT'
  | 'LIGHT_19FT'
  | 'VAN';

export interface ReeferClearances {
  topClearanceM: number;
  rearDoorGapM: number;
  frontAirGapM: number;
}

export interface Vehicle {
  id: string;
  name: string;
  kind: VehicleKind;
  innerLengthM: number;
  innerWidthM: number;
  innerHeightM: number;
  maxPayloadKg: number;
  /** Position of the kingpin / front support, measured from the front wall (m). */
  kingpinPosM?: number;
  /** Position of the rear axle-group centre, measured from the front wall (m). */
  axleGroupPosM?: number;
  maxKingpinKg?: number;
  maxAxleGroupKg?: number;
  compartments?: Compartment[];
  reefer?: ReeferClearances;
  costPerKmInr: number;
  fixedTripCostInr: number;
  co2KgPerKm: number;
  /** Not in spec §5. */
  model?: VehicleModelId;
  /** Not in spec §5: true when dimensions are approximate seed values. */
  approximate?: boolean;
}

export interface Compartment {
  id: string;
  fromM: number;
  toM: number;
  tempClass: TempClassId;
}

export interface Placement {
  itemId: string;
  instance: number;
  x: number;
  y: number;
  z: number;
  l: number;
  w: number;
  h: number;
  compartmentId?: string;
  loadStep: number;
}

export type LimitedBy = 'SPACE' | 'WEIGHT' | 'BOTH' | 'NONE';

export interface PlanKpis {
  volumeFillPct: number;
  weightFillPct: number;
  limitedBy: LimitedBy;
  cogXM: number;
  kingpinKg?: number;
  axleGroupKg?: number;
  costPerUnitInr: number;
  co2Kg: number;
}

export interface LoadPlan {
  vehicleId: string;
  placements: Placement[];
  unplaced: { itemId: string; reason: string }[];
  kpis: PlanKpis;
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Supporting master data (not in spec §5, used by seed data and pages)
// ---------------------------------------------------------------------------

export interface TempClass {
  id: TempClassId;
  label: string;
  minC: number;
  maxC: number;
  /** Allowed excursion band, if any (e.g. CRT 15–30 °C). */
  excursionMinC?: number;
  excursionMaxC?: number;
  typicalGoods: string;
  colorHex: string;
}

export interface FreightTypeDef {
  id: FreightType;
  label: string;
  description: string;
  defaultVehicleId: string;
  defaultTempClass: TempClassId;
  /** Rule ids switched on by default for this freight type. */
  rules: string[];
  businessRules: string[];
}

export interface Warehouse {
  id: string;
  name: string;
  city: string;
  zone: TempClassId;
  lat: number;
  lng: number;
}

export interface InventoryRecord {
  id: string;
  warehouseId: string;
  itemId: string;
  batch: string;
  qty: number;
  /** ISO date (yyyy-mm-dd). */
  expiry: string;
  bin: string;
}

export interface DemandHistory {
  itemId: string;
  /** Daily demand, oldest first. */
  daily: number[];
}

export type ShipmentStatus = 'PLANNED' | 'LOADING' | 'IN_TRANSIT' | 'DELIVERED' | 'DELAYED' | 'EXCURSION';

export interface Shipment {
  id: string;
  origin: string;
  destination: string;
  lane: string;
  freightType: FreightType;
  vehicleId: string;
  status: ShipmentStatus;
  fillPct: number;
  departure: string;
  eta: string;
  onTime: boolean;
  inFull: boolean;
  greenCorridor: boolean;
  originLatLng: [number, number];
  destLatLng: [number, number];
}

export interface KpiMonth {
  month: string;
  avgFillManualPct: number;
  avgFillOptimizedPct: number;
  trucksSaved: number;
  freightSavedInr: number;
  co2AvoidedKg: number;
  coldChainCompliancePct: number;
  otifPct: number;
  criticalOnTimePct: number;
  excursions: number;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  freightType: FreightType;
  vehicleId: string;
  lines: OrderLine[];
}

export type OrganType = 'HEART' | 'LUNGS' | 'LIVER' | 'PANCREAS' | 'KIDNEY';
export type CorridorCargo = OrganType | 'BLOOD_UNITS' | 'EMERGENCY_DRUGS' | 'OXYGEN';

export interface CorridorScenario {
  id: string;
  name: string;
  city: string;
  cargo: CorridorCargo;
  originHospital: string;
  destinationHospital: string;
  routeFile: string;
  distanceKm: number;
  tempClass: TempClassId;
}
