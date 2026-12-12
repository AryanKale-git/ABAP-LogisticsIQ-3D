import { tempClasses } from '@/data';
import { detectDeviations } from '@/engine/coldchain/excursion';
import { arithmeticMean, meanKineticTemperature } from '@/engine/coldchain/mkt';
import { simulateCrtTrip, simulateSensor } from '@/engine/coldchain/sensorSim';
import { bandOf, setPointOf } from '@/engine/coldchain/tempClasses';
import { simulateTrip } from '@/engine/coldchain/trip';

const reading = (t: number, tempC: number) => ({ t, tempC, doorOpen: false });

describe('meanKineticTemperature', () => {
  it('equals the temperature for a constant series', () => {
    expect(meanKineticTemperature([25, 25, 25])).toBeCloseTo(25, 6);
  });

  it('is above the arithmetic mean when temperatures vary', () => {
    const xs = [15, 20, 25, 30, 35];
    expect(meanKineticTemperature(xs)).toBeGreaterThan(arithmeticMean(xs));
  });

  it('matches a hand-computed value', () => {
    // ΔH/R = 10 000 K; temps 20 °C and 30 °C.
    const hr = 83144 / 8.3144598;
    const expected = hr / -Math.log((Math.exp(-hr / 293.15) + Math.exp(-hr / 303.15)) / 2) - 273.15;
    expect(meanKineticTemperature([20, 30])).toBeCloseTo(expected, 9);
    expect(expected).toBeGreaterThan(25.5);
  });
});

describe('detectDeviations', () => {
  const band = { minC: 2, maxC: 8 };

  it('splits short deviations from confirmed excursions', () => {
    const rs = [
      ...Array.from({ length: 10 }, (_, t) => reading(t, 5)),
      ...Array.from({ length: 5 }, (_, i) => reading(10 + i, 9)), // 5 min high
      ...Array.from({ length: 10 }, (_, i) => reading(15 + i, 5)),
      ...Array.from({ length: 40 }, (_, i) => reading(25 + i, 1)), // 40 min low, ongoing
    ];
    const d = detectDeviations(rs, band, 30);
    expect(d).toHaveLength(2);
    expect(d[0]).toMatchObject({
      direction: 'HIGH',
      durationMin: 5,
      excursion: false,
      ongoing: false,
      peakC: 9,
    });
    expect(d[1]).toMatchObject({
      direction: 'LOW',
      durationMin: 40,
      excursion: true,
      confirmedAtMin: 54,
      ongoing: true,
    });
  });

  it('treats the band limits as inside', () => {
    expect(detectDeviations([reading(0, 2), reading(1, 8)], band, 1)).toEqual([]);
  });
});

describe('sensor simulation', () => {
  it('is deterministic for a seed and stays near the set point without disturbances', () => {
    const a = simulateSensor({ setPointC: 5, durationMin: 600, seed: 3 });
    const b = simulateSensor({ setPointC: 5, durationMin: 600, seed: 3 });
    expect(a).toEqual(b);
    const band = bandOf(tempClasses, 'REFRIGERATED');
    expect(detectDeviations(a, band, 30).filter((d) => d.excursion)).toEqual([]);
  });

  it('a reefer fault on a frozen compartment produces a confirmed excursion', () => {
    const rs = simulateSensor({
      setPointC: setPointOf(tempClasses, 'FROZEN_FOOD'),
      durationMin: 600,
      seed: 9,
      failureAtMin: 120,
    });
    const d = detectDeviations(rs, bandOf(tempClasses, 'FROZEN_FOOD'), 30);
    expect(d.some((x) => x.excursion && x.direction === 'HIGH' && x.startMin >= 120)).toBe(true);
  });

  it('a hot CRT trip has an MKT above its mild counterpart', () => {
    const mild = simulateCrtTrip(1, 48, 'MILD').map((r) => r.tempC);
    const hot = simulateCrtTrip(1, 48, 'HOT').map((r) => r.tempC);
    expect(meanKineticTemperature(hot)).toBeGreaterThan(meanKineticTemperature(mild));
    expect(meanKineticTemperature(mild)).toBeLessThan(25);
  });
});

describe('simulateTrip', () => {
  it('produces one trace per compartment and time-ordered alerts', () => {
    const r = simulateTrip({
      seed: 116,
      durationMin: 720,
      compartments: [
        { id: 'A', fromM: 0, toM: 4.4, tempClass: 'FROZEN_FOOD' },
        { id: 'B', fromM: 4.4, toM: 8.8, tempClass: 'CHILLED_FOOD' },
      ],
      tempClasses,
      stops: 3,
      failureAtMin: 400,
      excursionMinutes: 30,
      lengthM: 13.3,
    });
    expect(r.traces).toHaveLength(2);
    expect(r.traces[0]!.readings).toHaveLength(721);
    const ts = r.alerts.map((a) => a.t);
    expect(ts).toEqual([...ts].sort((a, b) => a - b));
    expect(r.alerts.some((a) => a.level === 'danger' && /fault/.test(a.text))).toBe(true);
  });
});
