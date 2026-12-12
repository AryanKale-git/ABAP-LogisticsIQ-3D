import { describe, expect, it } from 'vitest';
import { corridorScenarios, items, scenarios, vehicles } from '@/data';
import { matchItem, parseIntent, tempFromText } from '@/engine/copilot/intent';

const ctx = { items, vehicles, scenarios, corridorScenarios };
const byId = new Map(items.map((i) => [i.id, i]));

describe('command bar intent parser (offline)', () => {
  it('parses the spec example into a reefer plan over 2 stops', () => {
    const i = parseIntent('plan 12 pallets of 2–8 °C vaccines in a reefer for 2 stops', ctx);
    expect(i.kind).toBe('PLAN');
    if (i.kind !== 'PLAN') return;
    expect(i.lines.reduce((n, l) => n + l.qty, 0)).toBe(12);
    expect(i.lines.map((l) => l.dropStop)).toEqual([1, 2]);
    expect(byId.get(i.lines[0]!.itemId)!.tempClass).toBe('REFRIGERATED');
    expect(i.vehicleId).toBe('REEFER_32FT');
  });

  it('spreads an uneven quantity with the remainder on stop 1', () => {
    const i = parseIntent('plan 10 biscuits pallets in a 32 ft truck for 3 stops', ctx);
    expect(i.kind).toBe('PLAN');
    if (i.kind !== 'PLAN') return;
    expect(i.lines.map((l) => l.qty)).toEqual([4, 3, 3]);
    expect(i.vehicleId).toBe('TRUCK_32FT');
  });

  it('accepts number words', () => {
    const i = parseIntent('load five cartons of ice cream in a multi-temp trailer', ctx);
    expect(i.kind).toBe('PLAN');
    if (i.kind === 'PLAN') {
      expect(i.lines[0]!.qty).toBe(5);
      expect(i.vehicleId).toBe('MULTI_TEMP_TRAILER');
    }
  });

  it('routes navigation, scenarios, corridor runs and theme', () => {
    expect(parseIntent('open cold chain', ctx)).toMatchObject({ kind: 'NAVIGATE', route: '/cold-chain' });
    expect(parseIntent('show inventory', ctx)).toMatchObject({ kind: 'NAVIGATE', route: '/inventory' });
    expect(parseIntent('load the e-commerce scenario', ctx)).toMatchObject({ kind: 'SCENARIO', scenarioId: 'ecom-4-stop' });
    expect(parseIntent('heart transfer chennai', ctx)).toMatchObject({ kind: 'CORRIDOR', scenarioId: 'chennai-heart' });
    expect(parseIntent('switch to light mode', ctx)).toEqual({ kind: 'THEME', theme: 'light' });
    expect(parseIntent('open about page', ctx)).toMatchObject({ kind: 'NAVIGATE', route: '/about' });
  });

  it('returns UNKNOWN for free questions', () => {
    expect(parseIntent('why is my axle overloaded?', ctx).kind).toBe('UNKNOWN');
    expect(parseIntent('', ctx).kind).toBe('UNKNOWN');
  });

  it('temperature phrases', () => {
    expect(tempFromText('frozen peas')).toBe('FROZEN_FOOD');
    expect(tempFromText('-70 c mrna')).toBe('ULTRA_LOW');
    expect(tempFromText('2-8c')).toBe('REFRIGERATED');
    expect(matchItem('zzz qqq', items)).toBeNull();
  });
});
