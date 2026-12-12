import type { PackRule, RuleId } from '../types';
import { axleLoadRule } from './axleLoad';
import { boundsRule } from './bounds';
import { criticalNearDoorRule } from './criticalNearDoor';
import { crushLimitRule } from './crushLimit';
import { fragileRule } from './fragile';
import { hazmatSegregationRule } from './hazmatSegregation';
import { heavyBottomRule } from './heavyBottom';
import { multiDropLifoRule } from './multiDropLifo';
import { noOverlapRule } from './noOverlap';
import { orientationRule } from './orientation';
import { payloadRule } from './payload';
import { reeferAirflowRule } from './reeferAirflow';
import { supportRule } from './support';
import { temperatureRule } from './temperature';

/** Rule pipeline, cheapest checks first so infeasible candidates are rejected early. */
export const RULES: PackRule[] = [
  boundsRule,
  payloadRule,
  orientationRule,
  reeferAirflowRule,
  temperatureRule,
  multiDropLifoRule,
  noOverlapRule,
  supportRule,
  fragileRule,
  crushLimitRule,
  hazmatSegregationRule,
  heavyBottomRule,
  criticalNearDoorRule,
  axleLoadRule,
];

export const RULE_IDS = RULES.map((r) => r.id);
export const LOCKED_RULES: RuleId[] = RULES.filter((r) => r.locked).map((r) => r.id);
export const ruleById = (id: RuleId) => RULES.find((r) => r.id === id);

/** Metadata for the rules panel in the UI. */
export const RULE_META = RULES.map(({ id, label, description, hard, locked }) => ({
  id,
  label,
  description,
  hard,
  locked: !!locked,
}));

export {
  axleLoadRule,
  boundsRule,
  criticalNearDoorRule,
  crushLimitRule,
  fragileRule,
  hazmatSegregationRule,
  heavyBottomRule,
  multiDropLifoRule,
  noOverlapRule,
  orientationRule,
  payloadRule,
  reeferAirflowRule,
  supportRule,
  temperatureRule,
};
