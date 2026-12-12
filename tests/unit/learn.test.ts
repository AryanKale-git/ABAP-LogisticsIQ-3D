import { describe, expect, it } from 'vitest';
import { simulateBullwhip } from '@/engine/learn/bullwhip';
import { cubeOrWeigh } from '@/engine/learn/cubeWeigh';
import { packExtremePoints2d } from '@/engine/learn/extremePoints2d';

describe('bullwhip simulator', () => {
  const base = { leadTimeWeeks: 2, overreaction: 0.6, shareInfo: false };
  it('amplifies order variance up the chain', () => {
    const r = simulateBullwhip(base);
    expect(r.varianceRatio[0]!).toBeGreaterThan(1);
    for (let t = 1; t < 4; t++) expect(r.varianceRatio[t]!).toBeGreaterThan(r.varianceRatio[t - 1]!);
  });
  it('longer lead times and overreaction make it worse; sharing information helps', () => {
    const f = simulateBullwhip(base).varianceRatio[3]!;
    expect(simulateBullwhip({ ...base, leadTimeWeeks: 4 }).varianceRatio[3]!).toBeGreaterThan(f);
    expect(simulateBullwhip({ ...base, overreaction: 0.2 }).varianceRatio[3]!).toBeLessThan(f);
    expect(simulateBullwhip({ ...base, shareInfo: true }).varianceRatio[3]!).toBeLessThan(f);
  });
  it('is deterministic', () => {
    expect(simulateBullwhip(base)).toEqual(simulateBullwhip(base));
  });
});

describe('cube out vs weigh out', () => {
  it('light goods fill the space, dense goods hit the weight limit', () => {
    const light = cubeOrWeigh(58, 15000, 80);
    expect(light.limit).toBe('CUBE');
    expect(light.weightFillPct).toBeLessThan(50);
    const dense = cubeOrWeigh(58, 15000, 900);
    expect(dense.limit).toBe('WEIGHT');
    expect(dense.weightFillPct).toBeCloseTo(100);
    expect(dense.volumeFillPct).toBeLessThan(30);
  });
});

describe('2-D extreme points', () => {
  it('places boxes without overlap inside the container', () => {
    const steps = packExtremePoints2d(10, 6, [
      { w: 4, h: 3 },
      { w: 3, h: 2 },
      { w: 3, h: 3 },
      { w: 4, h: 2 },
      { w: 2, h: 2 },
    ]);
    const boxes = steps.flatMap((s) => (s.placed ? [s.placed] : []));
    expect(boxes.length).toBe(5);
    expect(steps[0]!.chosen).toEqual([0, 0]);
    for (const b of boxes) expect(b.x + b.w <= 10 && b.y + b.h <= 6).toBe(true);
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const c = boxes[j]!;
        expect(a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h).toBe(false);
      }
  });
});
