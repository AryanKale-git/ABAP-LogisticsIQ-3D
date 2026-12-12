/**
 * Internal types for the packing engine. Public plan types (Placement, LoadPlan, PlanKpis)
 * live in src/types/domain.ts.
 *
 * Coordinates: x along the vehicle length (0 = front wall / cab side, increasing toward the
 * rear doors), y across the width, z up from the floor. All lengths in metres.
 */
import type { Compartment, Item, LoadPlan, TempClassId, Vehicle } from '@/types/domain';

export interface Box {
  x: number;
  y: number;
  z: number;
  l: number;
  w: number;
  h: number;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** One physical unit to load (an order line of qty 5 becomes 5 units). */
export interface PackUnit {
  uid: string;
  item: Item;
  instance: number;
  dropStop: number;
}

export interface SupportInfo {
  /** Fraction (0..1) of the candidate's base resting on the floor or on other boxes. */
  supportedFraction: number;
  /** Indices into PackState.placed of the boxes directly underneath, with their share of the load. */
  supporters: { idx: number; share: number }[];
  onFloor: boolean;
}

export interface Candidate extends Box {
  unit: PackUnit;
  compartment?: Compartment;
  /** Lazily computed by geometry.getSupport(); shared by several rules. */
  support?: SupportInfo;
}

export interface PlacedBox extends Box {
  unit: PackUnit;
  compartmentId?: string;
  supporters: { idx: number; share: number }[];
  /** Weight currently resting on this box, directly or through boxes above it (kg). */
  loadOnTopKg: number;
  /** Order in which the packer placed the box (not the physical load sequence). */
  order: number;
}

export interface PackState {
  vehicle: Vehicle;
  placed: PlacedBox[];
  totalWeightKg: number;
  /** Largest x of any placed box, per drop stop (for multi-drop LIFO). */
  maxXByStop: Map<number, number>;
  /** Smallest x + l of any placed box, per drop stop. */
  minXEndByStop: Map<number, number>;
  /** Placed boxes bucketed by x cell, for fast overlap queries. */
  grid: Map<number, number[]>;
  /** Count of placed actively-controlled items per temperature class (passive shippers excluded). */
  activeClasses: Map<TempClassId, number>;
  /** Indices of placed items that carry a hazmat class. */
  hazmatIdx: number[];
}

export type RuleId =
  | 'bounds'
  | 'noOverlap'
  | 'support'
  | 'fragile'
  | 'crushLimit'
  | 'heavyBottom'
  | 'orientation'
  | 'payload'
  | 'axleLoad'
  | 'temperature'
  | 'reeferAirflow'
  | 'hazmatSegregation'
  | 'multiDropLifo'
  | 'criticalNearDoor';

export interface RuleVerdict {
  ok: boolean;
  /** Soft-rule cost added to the merit score (lower is better). */
  penalty?: number;
  reason?: string;
}

export const OK: RuleVerdict = { ok: true };

export interface HazmatRuleDef {
  a: string;
  b: string;
  minSeparationM: number | null;
  reason: string;
}

export interface HazmatMatrixDef {
  rules: HazmatRuleDef[];
  uprightClasses: string[];
}

export interface PackParams {
  /** Minimum supported fraction of the base (support rule). Default 0.75. */
  minSupportFraction: number;
  /** Trip distance used for cost and CO₂ (km). */
  distanceKm: number;
  /** Penalty weight per metre of distance from the doors for CRITICAL items. */
  criticalDoorWeight: number;
  /** Penalty weight for heavy-over-light stacking. */
  heavyBottomWeight: number;
  /** A critical item farther than this from the doors raises a warning (m). */
  criticalMaxDoorDistanceM: number;
}

export interface PackContext {
  enabled: ReadonlySet<RuleId>;
  params: PackParams;
  hazmat: HazmatMatrixDef;
}

export interface PackRule {
  id: RuleId;
  label: string;
  description: string;
  /** Hard rules reject a candidate; soft rules only add a penalty. */
  hard: boolean;
  /** Always on (physical constraints). The UI shows these as locked. */
  locked?: boolean;
  check?: (c: Candidate, s: PackState, ctx: PackContext) => RuleVerdict;
  /** Plan-level warnings after packing. */
  finalize?: (s: PackState, ctx: PackContext) => string[];
}

export interface PackOptions {
  /** Improvement-phase wall-clock budget (ms). Default 1500. */
  timeBudgetMs?: number;
  /** Hard cap on improvement iterations (useful for deterministic tests). */
  maxIterations?: number;
  seed?: number;
}

export interface PackResult {
  plan: LoadPlan;
  state: PackState;
  /** Units that did not fit, for multi-vehicle mode. */
  leftover: PackUnit[];
  penaltySum: number;
}
