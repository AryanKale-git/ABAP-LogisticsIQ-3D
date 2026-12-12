/**
 * Generates all seed JSON in src/data/ from the constants below and a fixed RNG seed.
 * Run with `npm run seed`. Output is deterministic: running it twice gives identical files.
 *
 * Every number here is an ILLUSTRATIVE seed value for an educational demo. Vehicle inner
 * dimensions are approximate. Costs, payloads, emission factors and temperature bands are
 * configurable and must not be used for clinical or regulatory decisions.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/lib/rng.ts';
import type {
  CorridorScenario,
  DemandHistory,
  FreightType,
  FreightTypeDef,
  InventoryRecord,
  Item,
  KpiMonth,
  OrderLine,
  PackagingKind,
  Priority,
  Rotation,
  Scenario,
  Shipment,
  ShipmentStatus,
  TempClass,
  TempClassId,
  Vehicle,
  Warehouse,
} from '../src/types/domain.ts';

const SEED = 20261206;
/** Fixed "today" so expiry dates and histories never drift between runs. */
const REFERENCE_DATE = '2026-12-01';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'src', 'data');
const rng = createRng(SEED);

const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// ---------------------------------------------------------------------------
// Temperature classes (spec §6.4)
// ---------------------------------------------------------------------------
const tempClasses: TempClass[] = [
  {
    id: 'AMBIENT',
    label: 'Ambient',
    minC: 5,
    maxC: 35,
    typicalGoods: 'FMCG, general cargo, hardware',
    colorHex: '#94a3b8',
  },
  {
    id: 'CRT',
    label: 'Controlled room temp (CRT)',
    minC: 20,
    maxC: 25,
    excursionMinC: 15,
    excursionMaxC: 30,
    typicalGoods: 'Many tablets and capsules',
    colorHex: '#a78bfa',
  },
  {
    id: 'COOL',
    label: 'Cool',
    minC: 8,
    maxC: 15,
    typicalGoods: 'Some medicines, produce',
    colorHex: '#38bdf8',
  },
  {
    id: 'REFRIGERATED',
    label: 'Refrigerated',
    minC: 2,
    maxC: 8,
    typicalGoods: 'Vaccines, insulin, many biologics',
    colorHex: '#22d3ee',
  },
  {
    id: 'CHILLED_FOOD',
    label: 'Chilled food',
    minC: 0,
    maxC: 4,
    typicalGoods: 'Dairy, meat, ready meals',
    colorHex: '#60a5fa',
  },
  {
    id: 'FROZEN_PHARMA',
    label: 'Frozen (pharma)',
    minC: -25,
    maxC: -10,
    typicalGoods: 'Some vaccines and biologics',
    colorHex: '#818cf8',
  },
  {
    id: 'FROZEN_FOOD',
    label: 'Frozen (food)',
    minC: -30,
    maxC: -18,
    typicalGoods: 'Frozen food',
    colorHex: '#6366f1',
  },
  {
    id: 'ULTRA_LOW',
    label: 'Ultra-low',
    minC: -90,
    maxC: -60,
    typicalGoods: 'mRNA vaccines, some cell products (dry-ice shippers)',
    colorHex: '#c084fc',
  },
  {
    id: 'CRYOGENIC',
    label: 'Cryogenic',
    minC: -196,
    maxC: -150,
    typicalGoods: 'Cell & gene therapies (liquid-nitrogen dry shippers)',
    colorHex: '#e879f9',
  },
];

const bloodComponents = [
  { id: 'RED_CELLS', label: 'Blood: red cells', minC: 2, maxC: 6, note: 'Validated blood cooler' },
  { id: 'PLATELETS', label: 'Blood: platelets', minC: 20, maxC: 24, note: 'With gentle agitation' },
  { id: 'PLASMA', label: 'Blood: plasma', minC: -40, maxC: -18, note: '−18 °C or colder' },
];

// ---------------------------------------------------------------------------
// Vehicles (spec §6.1): 12 vehicles, approximate inner dimensions
// x is measured from the front wall of the cargo space. For rigid trucks the "kingpin"
// field holds the front-axle position (negative: in front of the cargo box).
// ---------------------------------------------------------------------------
const vehicles: Vehicle[] = [
  {
    id: 'VAN',
    name: 'Light commercial van',
    kind: 'VAN',
    model: 'VAN',
    innerLengthM: 3.1,
    innerWidthM: 1.7,
    innerHeightM: 1.7,
    maxPayloadKg: 1200,
    kingpinPosM: -0.9,
    axleGroupPosM: 2.4,
    maxKingpinKg: 700,
    maxAxleGroupKg: 1100,
    costPerKmInr: 18,
    fixedTripCostInr: 1200,
    co2KgPerKm: 0.22,
    approximate: true,
  },
  {
    id: 'TRUCK_19FT',
    name: '19 ft light truck',
    kind: 'TRUCK',
    model: 'LIGHT_19FT',
    innerLengthM: 5.8,
    innerWidthM: 2.2,
    innerHeightM: 2.2,
    maxPayloadKg: 7000,
    kingpinPosM: -1.4,
    axleGroupPosM: 3.9,
    maxKingpinKg: 3200,
    maxAxleGroupKg: 6500,
    costPerKmInr: 32,
    fixedTripCostInr: 2500,
    co2KgPerKm: 0.42,
    approximate: true,
  },
  {
    id: 'TRUCK_24FT',
    name: '24 ft truck',
    kind: 'TRUCK',
    model: 'LIGHT_19FT',
    innerLengthM: 7.3,
    innerWidthM: 2.35,
    innerHeightM: 2.35,
    maxPayloadKg: 9500,
    kingpinPosM: -1.5,
    axleGroupPosM: 4.9,
    maxKingpinKg: 4200,
    maxAxleGroupKg: 8800,
    costPerKmInr: 38,
    fixedTripCostInr: 3000,
    co2KgPerKm: 0.52,
    approximate: true,
  },
  {
    id: 'TRUCK_32FT',
    name: 'Indian 32 ft truck (MXL)',
    kind: 'TRUCK',
    model: 'INDIAN_32FT',
    innerLengthM: 9.75,
    innerWidthM: 2.44,
    innerHeightM: 2.44,
    maxPayloadKg: 15000,
    kingpinPosM: -1.6,
    axleGroupPosM: 6.6,
    maxKingpinKg: 6000,
    maxAxleGroupKg: 13500,
    costPerKmInr: 48,
    fixedTripCostInr: 4000,
    co2KgPerKm: 0.68,
    approximate: true,
  },
  {
    id: 'REEFER_19FT',
    name: '19 ft reefer truck',
    kind: 'TRUCK',
    model: 'REEFER',
    innerLengthM: 5.6,
    innerWidthM: 2.1,
    innerHeightM: 2.05,
    maxPayloadKg: 5000,
    kingpinPosM: -1.4,
    axleGroupPosM: 3.8,
    maxKingpinKg: 2400,
    maxAxleGroupKg: 4600,
    reefer: { topClearanceM: 0.22, rearDoorGapM: 0.1, frontAirGapM: 0.1 },
    costPerKmInr: 45,
    fixedTripCostInr: 3200,
    co2KgPerKm: 0.55,
    approximate: true,
  },
  {
    id: 'REEFER_32FT',
    name: '32 ft reefer truck',
    kind: 'TRUCK',
    model: 'REEFER',
    innerLengthM: 9.5,
    innerWidthM: 2.35,
    innerHeightM: 2.3,
    maxPayloadKg: 12000,
    kingpinPosM: -1.6,
    axleGroupPosM: 6.4,
    maxKingpinKg: 5000,
    maxAxleGroupKg: 11000,
    reefer: { topClearanceM: 0.22, rearDoorGapM: 0.1, frontAirGapM: 0.1 },
    costPerKmInr: 65,
    fixedTripCostInr: 5000,
    co2KgPerKm: 0.86,
    approximate: true,
  },
  {
    id: 'EU_CURTAINSIDE',
    name: 'EU curtainside trailer',
    kind: 'TRUCK',
    model: 'CURTAINSIDE',
    innerLengthM: 13.6,
    innerWidthM: 2.45,
    innerHeightM: 2.7,
    maxPayloadKg: 24000,
    kingpinPosM: 1.2,
    axleGroupPosM: 11.3,
    maxKingpinKg: 11500,
    maxAxleGroupKg: 21000,
    costPerKmInr: 70,
    fixedTripCostInr: 6000,
    co2KgPerKm: 0.85,
    approximate: true,
  },
  {
    id: 'REEFER_TRAILER',
    name: 'Reefer trailer',
    kind: 'REEFER_TRAILER',
    model: 'REEFER',
    innerLengthM: 13.3,
    innerWidthM: 2.46,
    innerHeightM: 2.5,
    maxPayloadKg: 22000,
    kingpinPosM: 1.2,
    axleGroupPosM: 11.0,
    maxKingpinKg: 11000,
    maxAxleGroupKg: 20000,
    reefer: { topClearanceM: 0.22, rearDoorGapM: 0.1, frontAirGapM: 0.1 },
    costPerKmInr: 85,
    fixedTripCostInr: 7500,
    co2KgPerKm: 1.02,
    approximate: true,
  },
  {
    id: 'MULTI_TEMP_TRAILER',
    name: 'Multi-temp reefer trailer',
    kind: 'MULTI_TEMP_TRAILER',
    model: 'MULTI_TEMP',
    innerLengthM: 13.3,
    innerWidthM: 2.46,
    innerHeightM: 2.5,
    maxPayloadKg: 21000,
    kingpinPosM: 1.2,
    axleGroupPosM: 11.0,
    maxKingpinKg: 10500,
    maxAxleGroupKg: 19500,
    compartments: [
      { id: 'A', fromM: 0, toM: 4.4, tempClass: 'FROZEN_FOOD' },
      { id: 'B', fromM: 4.4, toM: 8.8, tempClass: 'CHILLED_FOOD' },
      { id: 'C', fromM: 8.8, toM: 13.3, tempClass: 'AMBIENT' },
    ],
    reefer: { topClearanceM: 0.22, rearDoorGapM: 0.1, frontAirGapM: 0.1 },
    costPerKmInr: 95,
    fixedTripCostInr: 8500,
    co2KgPerKm: 1.1,
    approximate: true,
  },
  {
    id: 'CONTAINER_20',
    name: '20 ft container',
    kind: 'CONTAINER',
    model: 'CONTAINER_20',
    innerLengthM: 5.9,
    innerWidthM: 2.35,
    innerHeightM: 2.39,
    maxPayloadKg: 21000,
    kingpinPosM: 0.9,
    axleGroupPosM: 4.9,
    maxKingpinKg: 9000,
    maxAxleGroupKg: 18000,
    costPerKmInr: 55,
    fixedTripCostInr: 5500,
    co2KgPerKm: 0.78,
    approximate: true,
  },
  {
    id: 'CONTAINER_40',
    name: '40 ft container',
    kind: 'CONTAINER',
    model: 'CONTAINER_40',
    innerLengthM: 12.03,
    innerWidthM: 2.35,
    innerHeightM: 2.39,
    maxPayloadKg: 26000,
    kingpinPosM: 1.0,
    axleGroupPosM: 10.6,
    maxKingpinKg: 12000,
    maxAxleGroupKg: 22000,
    costPerKmInr: 65,
    fixedTripCostInr: 6500,
    co2KgPerKm: 0.88,
    approximate: true,
  },
  {
    id: 'CONTAINER_40HC',
    name: '40 ft high-cube container',
    kind: 'CONTAINER',
    model: 'CONTAINER_40HC',
    innerLengthM: 12.03,
    innerWidthM: 2.35,
    innerHeightM: 2.69,
    maxPayloadKg: 26000,
    kingpinPosM: 1.0,
    axleGroupPosM: 10.6,
    maxKingpinKg: 12000,
    maxAxleGroupKg: 22000,
    costPerKmInr: 66,
    fixedTripCostInr: 6600,
    co2KgPerKm: 0.9,
    approximate: true,
  },
];

// ---------------------------------------------------------------------------
// Hazmat segregation matrix (simplified, illustrative; not ADR/IMDG compliant)
// ---------------------------------------------------------------------------
const hazmatMatrix = {
  note: 'Simplified illustrative segregation matrix. Not a substitute for ADR / IMDG / national rules.',
  classes: ['1', '2.1', '2.2', '2.3', '3', '4.1', '4.2', '4.3', '5.1', '5.2', '6.1', '8', '9'],
  /** minSeparationM: minimum horizontal distance between packages; null = not in the same vehicle. */
  rules: [
    { a: '1', b: '*', minSeparationM: null, reason: 'Explosives travel alone' },
    { a: '3', b: '5.1', minSeparationM: 3, reason: 'Flammable liquids apart from oxidisers' },
    { a: '3', b: '5.2', minSeparationM: null, reason: 'Flammable liquids never with organic peroxides' },
    { a: '2.1', b: '5.1', minSeparationM: 3, reason: 'Flammable gas apart from oxidisers' },
    { a: '2.1', b: '2.2', minSeparationM: 1, reason: 'Flammable gas away from oxygen' },
    { a: '2.2', b: '3', minSeparationM: 1, reason: 'Oxygen cylinders away from flammable liquids' },
    { a: '4.2', b: '5.1', minSeparationM: 3, reason: 'Spontaneously combustible apart from oxidisers' },
    { a: '4.3', b: '8', minSeparationM: 1, reason: 'Water-reactive apart from corrosives' },
    { a: '6.1', b: '*FOOD', minSeparationM: null, reason: 'Toxic substances never with foodstuffs' },
    { a: '8', b: '5.1', minSeparationM: 1, reason: 'Corrosives away from oxidisers' },
  ],
  /** Classes that must travel upright (thisSideUp enforced) and be secured. */
  uprightClasses: ['2.1', '2.2', '2.3'],
};

// ---------------------------------------------------------------------------
// Freight types (spec §6.3)
// ---------------------------------------------------------------------------
const baseRules = [
  'bounds',
  'noOverlap',
  'support',
  'orientation',
  'payload',
  'crushLimit',
  'heavyBottom',
  'axleLoad',
];
const freightTypes: FreightTypeDef[] = [
  {
    id: 'GENERAL',
    label: 'General',
    description: 'FMCG and general cargo: pallets and cartons, maximise fill.',
    defaultVehicleId: 'TRUCK_32FT',
    defaultTempClass: 'AMBIENT',
    rules: [...baseRules, 'fragile'],
    businessRules: [
      'Heavy pallets on the floor, light cartons on top',
      'At least 75% of each base must be supported',
      'Keep the centre of gravity between the axles',
    ],
  },
  {
    id: 'ECOMMERCE_MULTIDROP',
    label: 'E-commerce multi-drop',
    description: 'Many small parcels for several stops on one route.',
    defaultVehicleId: 'TRUCK_19FT',
    defaultTempClass: 'AMBIENT',
    rules: [...baseRules, 'fragile', 'multiDropLifo'],
    businessRules: [
      'Last-in, first-out: stop 1 nearest the doors',
      'No re-handling of other stops at each drop',
      'Fragile parcels never under heavy ones',
    ],
  },
  {
    id: 'PHARMA',
    label: 'Pharma & medical',
    description: 'GDP-controlled medicines at CRT or 2–8 °C.',
    defaultVehicleId: 'REEFER_32FT',
    defaultTempClass: 'REFRIGERATED',
    rules: [...baseRules, 'fragile', 'temperature', 'reeferAirflow'],
    businessRules: [
      'Pre-cool the vehicle before loading',
      'Keep the max load line and air gaps clear',
      'Data logger active, seal number recorded',
    ],
  },
  {
    id: 'CRITICAL_MEDICAL',
    label: 'Critical medical (green corridor)',
    description: 'Organs, blood, emergency drugs and oxygen. Time beats cost.',
    defaultVehicleId: 'VAN',
    defaultTempClass: 'REFRIGERATED',
    rules: [...baseRules, 'fragile', 'temperature', 'hazmatSegregation', 'criticalNearDoor'],
    businessRules: [
      'Critical items nearest the doors for fastest hand-over',
      'Oxygen cylinders upright and secured (UN 2.2)',
      'Validated transport box at the correct temperature',
    ],
  },
  {
    id: 'COLD_CHAIN_FOOD',
    label: 'Cold chain food',
    description: 'Chilled and frozen food, often multi-temperature.',
    defaultVehicleId: 'MULTI_TEMP_TRAILER',
    defaultTempClass: 'CHILLED_FOOD',
    rules: [...baseRules, 'temperature', 'reeferAirflow'],
    businessRules: [
      'Frozen, chilled and ambient only in their own compartment',
      'Bulkheads between incompatible classes',
      'Never block floor airflow channels',
    ],
  },
  {
    id: 'FRAGILE_HIGH_VALUE',
    label: 'Fragile / high value',
    description: 'Electronics and glassware: protect, do not crush.',
    defaultVehicleId: 'TRUCK_24FT',
    defaultTempClass: 'AMBIENT',
    rules: [...baseRules, 'fragile'],
    businessRules: [
      'Nothing on top of fragile items',
      'This-side-up respected for every carton',
      'Crush limits checked for every stack',
    ],
  },
  {
    id: 'HAZMAT',
    label: 'Hazmat',
    description: 'Dangerous goods with simplified segregation rules.',
    defaultVehicleId: 'TRUCK_32FT',
    defaultTempClass: 'AMBIENT',
    rules: [...baseRules, 'hazmatSegregation'],
    businessRules: [
      'Flammables (3) kept apart from oxidisers (5.1)',
      'Gas cylinders upright and secured',
      'Toxic substances never with foodstuffs',
    ],
  },
];

// ---------------------------------------------------------------------------
// Items: 60 SKUs from templates (spec §8)
// ---------------------------------------------------------------------------
interface Template {
  prefix: string;
  name: string;
  count: number;
  freightType: FreightType;
  packaging: PackagingKind;
  dims: [number, number, number];
  dimJitter: number;
  weight: [number, number];
  stackable: boolean;
  maxLoadOnTop: [number, number];
  fragile: boolean;
  thisSideUp: boolean;
  rotations: Rotation[];
  tempClass: TempClassId;
  hazmatClass?: string;
  value: [number, number];
  priority: Priority;
  variants: string[];
}

const templates: Template[] = [
  {
    prefix: 'P',
    name: 'Euro pallet',
    count: 6,
    freightType: 'GENERAL',
    packaging: 'PALLET',
    dims: [1.2, 0.8, 1.4],
    dimJitter: 0.2,
    weight: [320, 720],
    stackable: true,
    maxLoadOnTop: [400, 800],
    fragile: false,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'AMBIENT',
    value: [18000, 95000],
    priority: 'NORMAL',
    variants: ['Detergent', 'Biscuits', 'Beverages', 'Rice 25 kg', 'Cooking oil', 'Soap bars'],
  },
  {
    prefix: 'C',
    name: 'FMCG carton',
    count: 6,
    freightType: 'GENERAL',
    packaging: 'CARTON',
    dims: [0.6, 0.4, 0.4],
    dimJitter: 0.1,
    weight: [8, 22],
    stackable: true,
    maxLoadOnTop: [60, 140],
    fragile: false,
    thisSideUp: false,
    rotations: ['ALL'],
    tempClass: 'AMBIENT',
    value: [900, 4500],
    priority: 'NORMAL',
    variants: ['Shampoo', 'Snacks', 'Toothpaste', 'Tea', 'Noodles', 'Spices'],
  },
  {
    prefix: 'T',
    name: 'Parcel',
    count: 6,
    freightType: 'ECOMMERCE_MULTIDROP',
    packaging: 'TOTE',
    dims: [0.5, 0.35, 0.3],
    dimJitter: 0.15,
    weight: [2, 14],
    stackable: true,
    maxLoadOnTop: [30, 80],
    fragile: false,
    thisSideUp: false,
    rotations: ['ALL'],
    tempClass: 'AMBIENT',
    value: [600, 8000],
    priority: 'NORMAL',
    variants: ['Small', 'Medium', 'Large', 'Apparel', 'Books', 'Home'],
  },
  {
    prefix: 'M',
    name: 'Medicine carton (CRT)',
    count: 4,
    freightType: 'PHARMA',
    packaging: 'CARTON',
    dims: [0.6, 0.4, 0.35],
    dimJitter: 0.08,
    weight: [9, 16],
    stackable: true,
    maxLoadOnTop: [80, 120],
    fragile: false,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'CRT',
    value: [12000, 60000],
    priority: 'HIGH',
    variants: ['Paracetamol', 'Antibiotic', 'Antacid', 'Vitamin'],
  },
  {
    prefix: 'V',
    name: 'Vaccine shipper 2–8 °C',
    count: 5,
    freightType: 'PHARMA',
    packaging: 'VACCINE_SHIPPER',
    dims: [0.6, 0.5, 0.5],
    dimJitter: 0.08,
    weight: [14, 24],
    stackable: true,
    maxLoadOnTop: [60, 90],
    fragile: false,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'REFRIGERATED',
    value: [80000, 450000],
    priority: 'HIGH',
    variants: ['Measles', 'Hepatitis B', 'Insulin', 'Rotavirus', 'Biologic'],
  },
  {
    prefix: 'U',
    name: 'Ultra-low dry-ice shipper',
    count: 2,
    freightType: 'PHARMA',
    packaging: 'VACCINE_SHIPPER',
    dims: [0.55, 0.55, 0.6],
    dimJitter: 0.05,
    weight: [28, 36],
    stackable: false,
    maxLoadOnTop: [0, 0],
    fragile: true,
    thisSideUp: true,
    rotations: ['XY'],
    tempClass: 'ULTRA_LOW',
    hazmatClass: '9',
    value: [600000, 1200000],
    priority: 'HIGH',
    variants: ['mRNA vaccine', 'Cell therapy'],
  },
  {
    prefix: 'O',
    name: 'Organ transport box',
    count: 2,
    freightType: 'CRITICAL_MEDICAL',
    packaging: 'ORGAN_BOX',
    dims: [0.55, 0.45, 0.5],
    dimJitter: 0.03,
    weight: [9, 14],
    stackable: false,
    maxLoadOnTop: [0, 0],
    fragile: true,
    thisSideUp: true,
    rotations: ['XY'],
    tempClass: 'REFRIGERATED',
    value: [250000, 400000],
    priority: 'CRITICAL',
    variants: ['Heart', 'Kidney'],
  },
  {
    prefix: 'B',
    name: 'Blood cooler',
    count: 2,
    freightType: 'CRITICAL_MEDICAL',
    packaging: 'ORGAN_BOX',
    dims: [0.6, 0.4, 0.45],
    dimJitter: 0.03,
    weight: [11, 18],
    stackable: true,
    maxLoadOnTop: [15, 25],
    fragile: true,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'REFRIGERATED',
    value: [40000, 90000],
    priority: 'CRITICAL',
    variants: ['Red cells', 'Plasma'],
  },
  {
    prefix: 'X',
    name: 'Oxygen cylinder',
    count: 2,
    freightType: 'CRITICAL_MEDICAL',
    packaging: 'CYLINDER',
    dims: [0.25, 0.25, 1.45],
    dimJitter: 0.02,
    weight: [55, 72],
    stackable: false,
    maxLoadOnTop: [0, 0],
    fragile: false,
    thisSideUp: true,
    rotations: ['XY'],
    tempClass: 'AMBIENT',
    hazmatClass: '2.2',
    value: [9000, 14000],
    priority: 'CRITICAL',
    variants: ['Type D 46 L', 'Type B 10 L'],
  },
  {
    prefix: 'K',
    name: 'Emergency drug kit',
    count: 2,
    freightType: 'CRITICAL_MEDICAL',
    packaging: 'CARTON',
    dims: [0.5, 0.35, 0.3],
    dimJitter: 0.05,
    weight: [6, 10],
    stackable: true,
    maxLoadOnTop: [30, 40],
    fragile: false,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'CRT',
    value: [30000, 75000],
    priority: 'CRITICAL',
    variants: ['Trauma kit', 'Antivenom'],
  },
  {
    prefix: 'D',
    name: 'Chilled food pallet',
    count: 4,
    freightType: 'COLD_CHAIN_FOOD',
    packaging: 'PALLET',
    dims: [1.2, 0.8, 1.5],
    dimJitter: 0.15,
    weight: [380, 650],
    stackable: false,
    maxLoadOnTop: [0, 0],
    fragile: false,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'CHILLED_FOOD',
    value: [40000, 120000],
    priority: 'HIGH',
    variants: ['Milk', 'Paneer', 'Yoghurt', 'Chicken'],
  },
  {
    prefix: 'F',
    name: 'Frozen food carton',
    count: 5,
    freightType: 'COLD_CHAIN_FOOD',
    packaging: 'FROZEN_CARTON',
    dims: [0.6, 0.4, 0.3],
    dimJitter: 0.1,
    weight: [10, 18],
    stackable: true,
    maxLoadOnTop: [100, 160],
    fragile: false,
    thisSideUp: false,
    rotations: ['ALL'],
    tempClass: 'FROZEN_FOOD',
    value: [2500, 7000],
    priority: 'NORMAL',
    variants: ['Ice cream', 'Peas', 'Fries', 'Fish', 'Parathas'],
  },
  {
    prefix: 'E',
    name: 'Electronics',
    count: 5,
    freightType: 'FRAGILE_HIGH_VALUE',
    packaging: 'ELECTRONICS',
    dims: [1.0, 0.25, 0.7],
    dimJitter: 0.35,
    weight: [8, 30],
    stackable: false,
    maxLoadOnTop: [0, 0],
    fragile: true,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'AMBIENT',
    value: [35000, 180000],
    priority: 'HIGH',
    variants: ['LED TV 55"', 'Laptop carton', 'Monitor', 'Server', 'Glassware'],
  },
  {
    prefix: 'H',
    name: 'Hazmat',
    count: 5,
    freightType: 'HAZMAT',
    packaging: 'DRUM',
    dims: [0.6, 0.6, 0.9],
    dimJitter: 0.1,
    weight: [60, 220],
    stackable: false,
    maxLoadOnTop: [0, 0],
    fragile: false,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'AMBIENT',
    value: [8000, 40000],
    priority: 'NORMAL',
    variants: ['Paint thinner', 'Pool oxidiser', 'Battery acid', 'Aerosols', 'Lithium batteries'],
  },
  {
    prefix: 'Z',
    name: 'Frozen biologic',
    count: 4,
    freightType: 'PHARMA',
    packaging: 'VACCINE_SHIPPER',
    dims: [0.5, 0.4, 0.4],
    dimJitter: 0.05,
    weight: [12, 20],
    stackable: true,
    maxLoadOnTop: [50, 80],
    fragile: false,
    thisSideUp: true,
    rotations: ['XY', 'YX'],
    tempClass: 'FROZEN_PHARMA',
    value: [150000, 380000],
    priority: 'HIGH',
    variants: ['Plasma derivative', 'Varicella vaccine', 'Enzyme', 'Antitoxin'],
  },
];

const hazmatByVariant: Record<string, string> = {
  'Paint thinner': '3',
  'Pool oxidiser': '5.1',
  'Battery acid': '8',
  Aerosols: '2.1',
  'Lithium batteries': '9',
};

const palette: Record<FreightType, string[]> = {
  GENERAL: ['#64748b', '#78716c', '#a8a29e', '#94a3b8', '#8b9bb4', '#a3a3a3'],
  ECOMMERCE_MULTIDROP: ['#d4a373', '#c9a227', '#b08968', '#ddb892', '#e6ccb2', '#c2a878'],
  PHARMA: ['#22d3ee', '#06b6d4', '#38bdf8', '#7dd3fc', '#a78bfa', '#818cf8'],
  CRITICAL_MEDICAL: ['#ef4444', '#f87171', '#e11d48', '#fb7185'],
  COLD_CHAIN_FOOD: ['#60a5fa', '#93c5fd', '#6366f1', '#a5b4fc', '#3b82f6'],
  FRAGILE_HIGH_VALUE: ['#f472b6', '#e879f9', '#c084fc', '#f0abfc', '#d8b4fe'],
  HAZMAT: ['#facc15', '#eab308', '#fde047', '#ca8a04', '#fbbf24'],
};

const items: Item[] = [];
for (const t of templates) {
  for (let i = 0; i < t.count; i++) {
    const n = items.length + 1;
    const variant = t.variants[i % t.variants.length]!;
    const j = () => 1 + rng.range(-t.dimJitter, t.dimJitter);
    const keepFootprint = t.packaging === 'PALLET';
    const hazmatClass = t.prefix === 'H' ? hazmatByVariant[variant] : t.hazmatClass;
    const item: Item = {
      id: `SKU-${String(n).padStart(3, '0')}`,
      sku: `${t.prefix}-${String(10 + i).padStart(2, '0')}`,
      name: `${variant} ${t.name.toLowerCase()}`.replace(/^\w/, (c) => c.toUpperCase()),
      lengthM: keepFootprint ? t.dims[0] : round(t.dims[0] * j()),
      widthM: keepFootprint ? t.dims[1] : round(t.dims[1] * j()),
      heightM: round(t.dims[2] * j()),
      weightKg: round(rng.range(t.weight[0], t.weight[1]), 1),
      stackable: t.stackable,
      maxLoadOnTopKg: Math.round(rng.range(t.maxLoadOnTop[0], t.maxLoadOnTop[1])),
      fragile: t.fragile,
      thisSideUp: t.thisSideUp,
      allowedRotations: t.rotations,
      tempClass: t.tempClass,
      valueInr: Math.round(rng.range(t.value[0], t.value[1]) / 100) * 100,
      priority: t.priority,
      colorHex: palette[t.freightType][i % palette[t.freightType].length],
      freightType: t.freightType,
      packaging: t.packaging,
    };
    if (hazmatClass) item.hazmatClass = hazmatClass;
    // Electronics: TVs are thin and tall; servers are heavy and stackable-ish.
    if (variant === 'Server')
      Object.assign(item, { lengthM: 0.8, widthM: 0.6, heightM: 0.5, stackable: true, maxLoadOnTopKg: 40 });
    if (variant === 'Laptop carton')
      Object.assign(item, { lengthM: 0.55, widthM: 0.45, heightM: 0.4, stackable: true, maxLoadOnTopKg: 30 });
    if (variant === 'Aerosols' || variant === 'Lithium batteries')
      Object.assign(item, {
        lengthM: 0.6,
        widthM: 0.4,
        heightM: 0.4,
        weightKg: round(rng.range(14, 24), 1),
        stackable: true,
        maxLoadOnTopKg: 80,
        packaging: 'CARTON',
      });
    items.push(item);
  }
}
if (items.length !== 60) throw new Error(`Expected 60 SKUs, got ${items.length}`);
const bySku = (sku: string) => {
  const it = items.find((i) => i.sku === sku);
  if (!it) throw new Error(`Unknown SKU ${sku}`);
  return it.id;
};

// ---------------------------------------------------------------------------
// Warehouses, inventory and demand history
// ---------------------------------------------------------------------------
const warehouses: Warehouse[] = [
  {
    id: 'WH-AMB',
    name: 'Bhiwandi ambient DC',
    city: 'Mumbai region',
    zone: 'AMBIENT',
    lat: 19.2967,
    lng: 73.0631,
  },
  {
    id: 'WH-COLD',
    name: 'Chennai cold room (2–8 °C)',
    city: 'Chennai',
    zone: 'REFRIGERATED',
    lat: 13.0827,
    lng: 80.2707,
  },
  {
    id: 'WH-FRZ',
    name: 'NCR freezer hub',
    city: 'Delhi NCR',
    zone: 'FROZEN_FOOD',
    lat: 28.4595,
    lng: 77.0266,
  },
];

const warehouseFor = (t: TempClassId): string => {
  if (['REFRIGERATED', 'CHILLED_FOOD', 'COOL'].includes(t)) return 'WH-COLD';
  if (['FROZEN_FOOD', 'FROZEN_PHARMA', 'ULTRA_LOW', 'CRYOGENIC'].includes(t)) return 'WH-FRZ';
  return 'WH-AMB';
};

const shelfLifeDays: Record<TempClassId, [number, number]> = {
  AMBIENT: [120, 720],
  CRT: [180, 900],
  COOL: [20, 90],
  REFRIGERATED: [30, 365],
  CHILLED_FOOD: [3, 21],
  FROZEN_PHARMA: [180, 720],
  FROZEN_FOOD: [60, 365],
  ULTRA_LOW: [90, 365],
  CRYOGENIC: [180, 720],
};

const inventory: InventoryRecord[] = [];
let invN = 1;
for (const item of items) {
  const batches = rng.int(1, 3);
  const [minLife, maxLife] = shelfLifeDays[item.tempClass];
  for (let b = 0; b < batches; b++) {
    // A few batches are already close to expiry so FEFO and alerts have something to show.
    const life = rng.chance(0.12)
      ? rng.int(1, Math.max(2, Math.round(minLife / 2)))
      : rng.int(minLife, maxLife);
    const rack = String.fromCharCode(65 + rng.int(0, 5));
    inventory.push({
      id: `INV-${String(invN++).padStart(4, '0')}`,
      warehouseId: warehouseFor(item.tempClass),
      itemId: item.id,
      batch: `B${rng.int(24, 26)}${String(rng.int(1, 52)).padStart(2, '0')}-${rng.int(100, 999)}`,
      qty: item.packaging === 'PALLET' ? rng.int(4, 40) : rng.int(10, 400),
      expiry: addDays(REFERENCE_DATE, life),
      bin: `${rack}-${String(rng.int(1, 12)).padStart(2, '0')}-${rng.int(1, 4)}`,
    });
  }
}

const demandHistory: DemandHistory[] = items.map((item) => {
  const base = item.packaging === 'PALLET' ? rng.range(2, 10) : rng.range(5, 60);
  const intermittent = rng.chance(0.2); // Z items
  const seasonalAmp = rng.range(0.05, 0.35);
  const trend = rng.range(-0.004, 0.008);
  const noise = intermittent ? 0.9 : rng.range(0.08, 0.35);
  const daily: number[] = [];
  for (let d = 0; d < 90; d++) {
    const dow = d % 7;
    const weekly = 1 + seasonalAmp * Math.sin((2 * Math.PI * dow) / 7) + (dow === 6 ? -seasonalAmp : 0);
    let v = base * (1 + trend * d) * weekly * (1 + rng.normal(0, noise));
    if (intermittent && rng.chance(0.55)) v = 0;
    daily.push(Math.max(0, Math.round(v)));
  }
  return { itemId: item.id, daily };
});

// Scale stock to demand so days of cover land between 5 and 50 days (deterministic, no RNG draws,
// so later seed data is unchanged). Gives a realistic mix of healthy, reorder-soon and reorder-now SKUs.
for (const h of demandHistory) {
  const recs = inventory.filter((r) => r.itemId === h.itemId);
  const raw = recs.reduce((n, r) => n + r.qty, 0);
  const recent = h.daily.slice(-28);
  const perDay = Math.max(0.5, recent.reduce((a, b) => a + b, 0) / recent.length);
  const coverDays = 5 + ((raw * 7919) % 46);
  const k = (perDay * coverDays) / Math.max(1, raw);
  for (const r of recs) r.qty = Math.max(1, Math.round(r.qty * k));
}

// ---------------------------------------------------------------------------
// Shipments (40) between Indian cities
// ---------------------------------------------------------------------------
const cities: Record<string, [number, number]> = {
  Mumbai: [19.076, 72.8777],
  Pune: [18.5204, 73.8567],
  Delhi: [28.6139, 77.209],
  Gurugram: [28.4595, 77.0266],
  Jaipur: [26.9124, 75.7873],
  Ahmedabad: [23.0225, 72.5714],
  Chennai: [13.0827, 80.2707],
  Bengaluru: [12.9716, 77.5946],
  Hyderabad: [17.385, 78.4867],
  Kolkata: [22.5726, 88.3639],
  Lucknow: [26.8467, 80.9462],
  Nagpur: [21.1458, 79.0882],
  Kochi: [9.9312, 76.2673],
  Indore: [22.7196, 75.8577],
};
const lanes: [string, string][] = [
  ['Mumbai', 'Pune'],
  ['Mumbai', 'Ahmedabad'],
  ['Delhi', 'Jaipur'],
  ['Gurugram', 'Lucknow'],
  ['Chennai', 'Bengaluru'],
  ['Chennai', 'Hyderabad'],
  ['Bengaluru', 'Kochi'],
  ['Hyderabad', 'Nagpur'],
  ['Kolkata', 'Lucknow'],
  ['Mumbai', 'Indore'],
];
const statuses: ShipmentStatus[] = [
  'PLANNED',
  'LOADING',
  'IN_TRANSIT',
  'IN_TRANSIT',
  'IN_TRANSIT',
  'DELIVERED',
  'DELIVERED',
  'DELAYED',
  'EXCURSION',
];
const shipments: Shipment[] = [];
for (let i = 0; i < 40; i++) {
  const [o, d] = rng.pick(lanes);
  const ft = rng.pick(freightTypes).id;
  const status = rng.pick(statuses);
  const dep = new Date(`${REFERENCE_DATE}T06:00:00Z`);
  dep.setUTCHours(dep.getUTCHours() + rng.int(-72, 36));
  const eta = new Date(dep.getTime() + rng.int(3, 26) * 3600_000);
  const green = ft === 'CRITICAL_MEDICAL' && rng.chance(0.7);
  const onTime = status !== 'DELAYED' && rng.chance(0.92);
  shipments.push({
    id: `S-${101 + i}`,
    origin: o,
    destination: d,
    lane: `${o} → ${d}`,
    freightType: ft,
    vehicleId: freightTypes.find((f) => f.id === ft)!.defaultVehicleId,
    status,
    fillPct: round(rng.range(ft === 'CRITICAL_MEDICAL' ? 15 : 38, 96), 1),
    departure: dep.toISOString(),
    eta: eta.toISOString(),
    onTime,
    inFull: rng.chance(0.95),
    greenCorridor: green,
    originLatLng: cities[o]!,
    destLatLng: cities[d]!,
  });
}

// Hand-placed cases so the Smart insights panel has something to explain (no RNG draws):
// S-104 and S-109 share the Mumbai → Ahmedabad lane, are still being planned and together fit
// one 32 ft truck; S-117 left badly under-filled.
for (const [id, fillPct, vehicleId] of [
  ['S-104', 46.5, 'TRUCK_32FT'],
  ['S-109', 35.5, 'TRUCK_24FT'],
] as const) {
  const s = shipments.find((x) => x.id === id);
  if (s) Object.assign(s, { status: 'PLANNED', freightType: 'GENERAL', greenCorridor: false, fillPct, vehicleId });
}
const underFilled = shipments.find((x) => x.id === 'S-117');
if (underFilled && !underFilled.greenCorridor) underFilled.fillPct = 24.8;

// ---------------------------------------------------------------------------
// KPI history: 6 months
// ---------------------------------------------------------------------------
const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const kpiHistory: KpiMonth[] = months.map((month, i) => {
  const manual = round(rng.range(54, 62), 1);
  const optimized = round(Math.min(93, manual + 18 + i * 1.6 + rng.range(-1.5, 1.5)), 1);
  const trucksSaved = Math.round(28 + i * 6 + rng.range(-4, 4));
  return {
    month,
    avgFillManualPct: manual,
    avgFillOptimizedPct: optimized,
    trucksSaved,
    freightSavedInr: Math.round(trucksSaved * rng.range(14000, 19000)),
    co2AvoidedKg: Math.round(trucksSaved * rng.range(260, 340)),
    coldChainCompliancePct: round(Math.min(99.8, 95 + i * 0.7 + rng.range(-0.6, 0.6)), 1),
    otifPct: round(Math.min(99, 88 + i * 1.3 + rng.range(-1, 1)), 1),
    criticalOnTimePct: round(Math.min(100, 93 + i * 1.1 + rng.range(-0.8, 0.8)), 1),
    excursions: Math.max(0, Math.round(14 - i * 2 + rng.range(-2, 2))),
  };
});

// ---------------------------------------------------------------------------
// Planner scenarios (spec §8)
// ---------------------------------------------------------------------------
const line = (sku: string, qty: number, dropStop = 1): OrderLine => ({ itemId: bySku(sku), qty, dropStop });
const scenarios: Scenario[] = [
  {
    id: 'fmcg-ftl',
    name: 'FMCG full truckload',
    description: 'Mixed FMCG pallets and cartons from Bhiwandi DC to a Pune distributor.',
    freightType: 'GENERAL',
    vehicleId: 'TRUCK_32FT',
    lines: [
      line('P-10', 7),
      line('P-11', 6),
      line('P-12', 6),
      line('P-13', 4),
      line('C-10', 56),
      line('C-11', 50),
      line('C-12', 42),
    ],
  },
  {
    id: 'ecom-4-stop',
    name: 'E-commerce 4-stop route',
    description: 'Parcels for four drops in one city; stop 1 must be nearest the doors.',
    freightType: 'ECOMMERCE_MULTIDROP',
    vehicleId: 'TRUCK_19FT',
    lines: [
      line('T-10', 52, 1),
      line('T-11', 39, 1),
      line('T-12', 39, 2),
      line('T-13', 46, 2),
      line('T-14', 39, 3),
      line('T-15', 46, 3),
      line('T-10', 39, 4),
      line('T-12', 39, 4),
    ],
  },
  {
    id: 'vaccine-reefer',
    name: 'Vaccine reefer (2–8 °C)',
    description: 'Routine immunisation resupply: vaccine shippers in a 32 ft reefer.',
    freightType: 'PHARMA',
    vehicleId: 'REEFER_32FT',
    lines: [line('V-10', 60), line('V-11', 50), line('V-12', 40), line('V-13', 40), line('V-14', 30)],
  },
  {
    id: 'multi-temp-grocery',
    name: 'Multi-temp grocery (chilled + frozen + ambient)',
    description: 'One trailer, three compartments: frozen front, chilled middle, ambient rear.',
    freightType: 'COLD_CHAIN_FOOD',
    vehicleId: 'MULTI_TEMP_TRAILER',
    lines: [
      line('F-10', 84),
      line('F-11', 70),
      line('F-12', 56),
      line('D-10', 4),
      line('D-11', 4),
      line('D-12', 3),
      line('P-11', 4),
      line('C-14', 56),
    ],
  },
  {
    id: 'hospital-emergency',
    name: 'Hospital emergency resupply (critical)',
    description: 'Blood, emergency drugs and oxygen for a trauma centre, critical items at the doors.',
    freightType: 'CRITICAL_MEDICAL',
    vehicleId: 'TRUCK_19FT',
    lines: [
      line('B-10', 8),
      line('B-11', 5),
      line('K-10', 13),
      line('K-11', 8),
      line('X-10', 16),
      line('X-11', 10),
      line('M-10', 39),
      line('M-11', 31),
    ],
  },
];

// ---------------------------------------------------------------------------
// Green-corridor scenarios. Routes live in src/data/routes/ (npm run fetch-routes); keep
// distanceKm in step with the fetched corridor length.
// Hospital names are fictional.
// ---------------------------------------------------------------------------
const corridorScenarios: CorridorScenario[] = [
  {
    id: 'chennai-heart',
    name: 'Heart transfer, Chennai',
    city: 'Chennai',
    cargo: 'HEART',
    originHospital: 'Marina Multispeciality Hospital',
    destinationHospital: 'Guindy Heart Institute',
    routeFile: 'chennai-heart.geojson',
    distanceKm: 11.4,
    tempClass: 'REFRIGERATED',
  },
  {
    id: 'pune-liver',
    name: 'Liver transfer, Pune',
    city: 'Pune',
    cargo: 'LIVER',
    originHospital: 'Deccan General Hospital',
    destinationHospital: 'Hadapsar Transplant Centre',
    routeFile: 'pune-liver.geojson',
    distanceKm: 12.1,
    tempClass: 'REFRIGERATED',
  },
  {
    id: 'delhi-blood',
    name: 'Emergency blood units, Delhi NCR',
    city: 'Delhi NCR',
    cargo: 'BLOOD_UNITS',
    originHospital: 'Central Blood Bank, Connaught Place',
    destinationHospital: 'Gurugram Trauma Centre',
    routeFile: 'delhi-blood.geojson',
    distanceKm: 31.0,
    tempClass: 'REFRIGERATED',
  },
];

const organViability = {
  note: 'Illustrative seed values for a demo. Not clinical guidance.',
  organs: [
    { id: 'HEART', label: 'Heart', minHours: 4, maxHours: 6 },
    { id: 'LUNGS', label: 'Lungs', minHours: 4, maxHours: 6 },
    { id: 'LIVER', label: 'Liver', minHours: 8, maxHours: 12 },
    { id: 'PANCREAS', label: 'Pancreas', minHours: 12, maxHours: 18 },
    { id: 'KIDNEY', label: 'Kidney', minHours: 24, maxHours: 36 },
  ],
  /** Non-organ corridor cargo: the window is the validated container's hold time. */
  otherCargo: [
    { id: 'BLOOD_UNITS', label: 'Blood units (validated cooler)', minHours: 4, maxHours: 6 },
    { id: 'EMERGENCY_DRUGS', label: 'Emergency drugs (insulated shipper)', minHours: 8, maxHours: 12 },
    { id: 'OXYGEN', label: 'Oxygen cylinders', minHours: 24, maxHours: 48 },
  ],
};

// ---------------------------------------------------------------------------
// Write files
// ---------------------------------------------------------------------------
const files: Record<string, unknown> = {
  'meta.json': { seed: SEED, referenceDate: REFERENCE_DATE, generatedBy: 'scripts/generate-seed-data.ts' },
  'tempClasses.json': {
    note: 'Seed values; verify against product labels, USP/WHO/GDP guidance and national transfusion guidelines.',
    classes: tempClasses,
    bloodComponents,
  },
  'vehicles.json': vehicles,
  'hazmatMatrix.json': hazmatMatrix,
  'freightTypes.json': freightTypes,
  'items.json': items,
  'warehouses.json': warehouses,
  'inventory.json': inventory,
  'demandHistory.json': demandHistory,
  'shipments.json': shipments,
  'kpiHistory.json': kpiHistory,
  'scenarios.json': scenarios,
  'corridorScenarios.json': corridorScenarios,
  'organViability.json': organViability,
};

mkdirSync(outDir, { recursive: true });
for (const [name, data] of Object.entries(files)) {
  writeFileSync(join(outDir, name), `${JSON.stringify(data, null, 2)}\n`);
}
console.log(`Wrote ${Object.keys(files).length} files to src/data (seed ${SEED}).`);
console.log(
  `  ${items.length} SKUs, ${vehicles.length} vehicles, ${inventory.length} inventory records, ${shipments.length} shipments`,
);
