import { buildContext } from '@/engine/packing/context';
import { commit, createState } from '@/engine/packing/packer';
import type { Candidate, PackContext, PackState, PackUnit } from '@/engine/packing/types';
import type { Item, Vehicle } from '@/types/domain';

export const hazmat = {
  rules: [
    { a: '1', b: '*', minSeparationM: null, reason: 'Explosives alone' },
    { a: '3', b: '5.1', minSeparationM: 3, reason: 'Flammable vs oxidiser' },
    { a: '6.1', b: '*FOOD', minSeparationM: null, reason: 'Toxic vs food' },
  ],
  uprightClasses: ['2.2'],
};

export const ALL_RULES = [
  'support',
  'fragile',
  'crushLimit',
  'heavyBottom',
  'orientation',
  'payload',
  'axleLoad',
  'temperature',
  'reeferAirflow',
  'hazmatSegregation',
  'multiDropLifo',
  'criticalNearDoor',
];

export function mkItem(o: Partial<Item> = {}): Item {
  return {
    id: 'I1',
    sku: 'T-01',
    name: 'Test item',
    lengthM: 1,
    widthM: 1,
    heightM: 1,
    weightKg: 100,
    stackable: true,
    maxLoadOnTopKg: 500,
    fragile: false,
    thisSideUp: false,
    allowedRotations: ['ALL'],
    tempClass: 'AMBIENT',
    valueInr: 1000,
    priority: 'NORMAL',
    ...o,
  };
}

export function mkVehicle(o: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 'V',
    name: 'Test truck',
    kind: 'TRUCK',
    innerLengthM: 10,
    innerWidthM: 2,
    innerHeightM: 2,
    maxPayloadKg: 10000,
    costPerKmInr: 50,
    fixedTripCostInr: 2000,
    co2KgPerKm: 0.7,
    ...o,
  };
}

let uid = 0;
export function mkUnit(item: Item = mkItem(), dropStop = 1): PackUnit {
  uid++;
  return { uid: `${item.id}#${uid}`, item, instance: uid, dropStop };
}

export function ctxWith(rules: string[], params = {}): PackContext {
  return buildContext(rules, hazmat, params);
}

export function cand(
  box: { x: number; y: number; z: number; l?: number; w?: number; h?: number },
  unit: PackUnit = mkUnit(),
): Candidate {
  return { l: unit.item.lengthM, w: unit.item.widthM, h: unit.item.heightM, ...box, unit };
}

/** State with the given candidates committed in order. */
export function stateWith(vehicle: Vehicle, placed: Candidate[] = []): PackState {
  const s = createState(vehicle);
  for (const c of placed) commit(c, s);
  return s;
}
