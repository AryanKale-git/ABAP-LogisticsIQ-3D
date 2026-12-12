/**
 * Offline, deterministic intent parser for the command bar. No AI: keyword and number matching
 * over the catalogue, vehicles, scenarios and pages. Examples:
 *   "plan 12 pallets of 2–8 °C vaccines in a reefer for 2 stops"
 *   "open cold chain"   "load the e-commerce scenario"   "heart transfer chennai"   "dark mode"
 */
import type { CorridorScenario, FreightType, Item, OrderLine, Scenario, TempClassId, Vehicle } from '@/types/domain';

export type Intent =
  | { kind: 'NAVIGATE'; route: string; label: string }
  | { kind: 'SCENARIO'; scenarioId: string; label: string }
  | { kind: 'CORRIDOR'; scenarioId: string; label: string }
  | { kind: 'THEME'; theme: 'dark' | 'light' }
  | {
      kind: 'PLAN';
      lines: OrderLine[];
      vehicleId: string | null;
      freightType: FreightType | null;
      stops: number;
      label: string;
    }
  | { kind: 'UNKNOWN' };

export interface IntentContext {
  items: Item[];
  vehicles: Vehicle[];
  scenarios: Scenario[];
  corridorScenarios: CorridorScenario[];
}

const PAGES: [RegExp, string, string][] = [
  [/\b(dashboard|mission control|home|kpi)/, '/', 'Dashboard'],
  [/\b(load )?planner\b|\b3d\b/, '/planner', '3D Load Planner'],
  [/\bcold[- ]?chain|\bsensor|\bexcursion|\bmkt\b|\bgdp\b/, '/cold-chain', 'Cold Chain'],
  [/\bgreen[- ]?corridor|\bcorridor\b|\borgan/, '/green-corridor', 'Green Corridor'],
  [/\binventory|\bstock\b|\bwarehouse|\bfefo|\breorder/, '/inventory', 'Inventory'],
  [/\blearn|\bexplain|\bhow (does|do)/, '/learn', 'Learn'],
  [/\bsettings?\b|\bpreferences/, '/settings', 'Settings'],
  [/\babout\b|\breadme\b|\bhelp\b|\bwho (made|built|developed)/, '/about', 'About LoadLens 3D'],
];

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20,
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/°\s*c/g, 'c')
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty)\b/g, (w) => String(NUMBER_WORDS[w]));

const tokens = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((t) => t.length > 2);
const STOP = new Set(['plan', 'the', 'and', 'for', 'with', 'into', 'stops', 'stop', 'drops', 'truck', 'load', 'some', 'units']);

/** Temperature class from phrases like "2-8c", "frozen", "-70", "ambient". */
export function tempFromText(t: string): TempClassId | null {
  if (/-\s?(60|70|80)\b|ultra[- ]?low/.test(t)) return 'ULTRA_LOW';
  if (/cryo|liquid nitrogen|-150|-196/.test(t)) return 'CRYOGENIC';
  if (/\b2\s?-\s?8\s?c?\b|refrigerat|vaccine|insulin/.test(t)) return 'REFRIGERATED';
  if (/frozen|freezer|-18|-20|-25|ice cream/.test(t)) return /pharma|plasma|vaccine/.test(t) ? 'FROZEN_PHARMA' : 'FROZEN_FOOD';
  if (/chilled|dairy|fresh/.test(t)) return 'CHILLED_FOOD';
  if (/\b15\s?-\s?25|\bcrt\b|room temp/.test(t)) return 'CRT';
  if (/ambient|dry/.test(t)) return 'AMBIENT';
  return null;
}

const PACK_WORDS: [RegExp, Item['packaging']][] = [
  [/pallet/, 'PALLET'],
  [/carton|box(es)?\b/, 'CARTON'],
  [/shipper/, 'VACCINE_SHIPPER'],
  [/cylinder|oxygen/, 'CYLINDER'],
  [/drum/, 'DRUM'],
  [/tote/, 'TOTE'],
];

/** Best-matching SKU: token overlap with the name, plus bonuses for temperature and packaging. */
export function matchItem(text: string, items: Item[]): Item | null {
  const t = norm(text);
  const words = tokens(text).filter((w) => !STOP.has(w) && !/^\d+$/.test(w));
  const temp = tempFromText(t);
  const pack = PACK_WORDS.find(([re]) => re.test(t))?.[1];
  let best: Item | null = null;
  let bestScore = 0;
  for (const it of items) {
    const name = new Set(tokens(it.name));
    let score = 0;
    for (const w of words) if (name.has(w) || name.has(w.replace(/s$/, ''))) score += 3;
    if (temp && it.tempClass === temp) score += 2;
    if (pack && it.packaging === pack) score += 1.5;
    if (score > bestScore) [best, bestScore] = [it, score];
  }
  return bestScore >= 3 ? best : null;
}

function matchVehicle(t: string, vehicles: Vehicle[], temp: TempClassId | null): string | null {
  const has = (id: string) => (vehicles.some((v) => v.id === id) ? id : null);
  if (/multi[- ]?temp/.test(t)) return has('MULTI_TEMP_TRAILER');
  if (/reefer|refrigerated truck|cold truck/.test(t)) {
    if (/trailer|40/.test(t)) return has('REEFER_TRAILER');
    if (/19/.test(t)) return has('REEFER_19FT');
    return has('REEFER_32FT');
  }
  if (/40\s?ft.*(hc|high)/.test(t)) return has('CONTAINER_40HC');
  if (/40\s?ft|forty/.test(t)) return has('CONTAINER_40');
  if (/20\s?ft|container/.test(t)) return has('CONTAINER_20');
  if (/\bvan\b/.test(t)) return has('VAN');
  if (/32\s?ft/.test(t)) return has(temp && temp !== 'AMBIENT' && temp !== 'CRT' ? 'REEFER_32FT' : 'TRUCK_32FT');
  if (/24\s?ft/.test(t)) return has('TRUCK_24FT');
  if (/19\s?ft/.test(t)) return has('TRUCK_19FT');
  return null;
}

export function parseIntent(input: string, ctx: IntentContext): Intent {
  const t = norm(input.trim());
  if (!t) return { kind: 'UNKNOWN' };

  if (/\b(dark|night) (mode|theme)\b/.test(t)) return { kind: 'THEME', theme: 'dark' };
  if (/\b(light|day) (mode|theme)\b/.test(t)) return { kind: 'THEME', theme: 'light' };

  // Corridor scenarios: an organ or blood plus a city name.
  for (const c of ctx.corridorScenarios) {
    const words = tokens(c.name);
    if (words.filter((w) => t.includes(w)).length >= 2) return { kind: 'CORRIDOR', scenarioId: c.id, label: c.name };
  }

  // "plan 12 pallets of ..." / "load 40 cartons ..."
  const plan = /\b(plan|load|ship|pack|send)\b/.test(t) && /\d/.test(t);
  if (plan) {
    const qty = Number(/(\d+)\s*(x\s*)?(pallets?|cartons?|boxes|shippers?|cylinders?|drums?|totes?|units?|pcs|[a-z]+)/.exec(t)?.[1] ?? 0);
    const stops = Math.max(1, Math.min(10, Number(/(\d+)\s*(stops?|drops?|deliveries)/.exec(t)?.[1] ?? 1)));
    const item = matchItem(t, ctx.items);
    if (item && qty > 0) {
      const temp = tempFromText(t) ?? item.tempClass;
      const lines: OrderLine[] = [];
      // Spread the quantity evenly over the stops (stop 1 gets any remainder).
      for (let s = 1; s <= stops; s++) {
        const q = Math.floor(qty / stops) + (s === 1 ? qty % stops : 0);
        if (q > 0) lines.push({ itemId: item.id, qty: q, dropStop: s });
      }
      return {
        kind: 'PLAN',
        lines,
        vehicleId: matchVehicle(t, ctx.vehicles, temp),
        freightType: item.freightType ?? null,
        stops,
        label: `${qty} × ${item.name}${stops > 1 ? ` over ${stops} stops` : ''}`,
      };
    }
  }

  // Planner scenarios by name words ("vaccine scenario", "e-commerce", "fmcg").
  if (/scenario|demo|example/.test(t) || plan) {
    let best: Scenario | null = null;
    let score = 0;
    for (const s of ctx.scenarios) {
      const n = tokens(s.name).filter((w) => t.includes(w)).length;
      if (n > score) [best, score] = [s, n];
    }
    if (best) return { kind: 'SCENARIO', scenarioId: best.id, label: best.name };
  }

  for (const [re, route, label] of PAGES) if (re.test(t)) return { kind: 'NAVIGATE', route, label };
  return { kind: 'UNKNOWN' };
}
