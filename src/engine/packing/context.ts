import type { Item, OrderLine } from '@/types/domain';
import { LOCKED_RULES } from './rules';
import type { HazmatMatrixDef, PackContext, PackParams, PackUnit, RuleId } from './types';

export const DEFAULT_PARAMS: PackParams = {
  minSupportFraction: 0.75,
  distanceKm: 250,
  criticalDoorWeight: 20,
  heavyBottomWeight: 0.5,
  criticalMaxDoorDistanceM: 2.5,
};

export function buildContext(
  enabled: Iterable<string>,
  hazmat: HazmatMatrixDef,
  params: Partial<PackParams> = {},
): PackContext {
  const set = new Set<RuleId>([...(enabled as Iterable<RuleId>), ...LOCKED_RULES]);
  return { enabled: set, hazmat, params: { ...DEFAULT_PARAMS, ...params } };
}

/** Expand order lines into one unit per physical piece. Unknown item ids are skipped. */
export function expandLines(lines: OrderLine[], items: Item[] | Map<string, Item>): PackUnit[] {
  const byId = items instanceof Map ? items : new Map(items.map((i) => [i.id, i]));
  const counter = new Map<string, number>();
  const units: PackUnit[] = [];
  for (const line of lines) {
    const item = byId.get(line.itemId);
    if (!item) continue;
    for (let q = 0; q < line.qty; q++) {
      const instance = (counter.get(item.id) ?? 0) + 1;
      counter.set(item.id, instance);
      units.push({ uid: `${item.id}#${instance}`, item, instance, dropStop: line.dropStop });
    }
  }
  return units;
}
