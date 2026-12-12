import {
  formatDims,
  formatDuration,
  formatInr,
  formatInrCompact,
  formatKg,
  formatNumber,
  formatPct,
  formatTempC,
  formatTempRange,
} from '@/lib/format';

describe('format', () => {
  it('formats INR with Indian grouping', () => {
    expect(formatInr(1234567)).toBe('₹12,34,567');
    expect(formatInr(14200)).toBe('₹14,200');
    expect(formatInr(99.5, 2)).toBe('₹99.50');
  });

  it('formats compact INR in lakh and crore', () => {
    expect(formatInrCompact(420000)).toBe('₹4.2 L');
    expect(formatInrCompact(13000000)).toBe('₹1.3 Cr');
    expect(formatInrCompact(950)).toBe('₹950');
    expect(formatInrCompact(-250000)).toBe('-₹2.5 L');
  });

  it('formats numbers, percentages and mass', () => {
    expect(formatNumber(1234567)).toBe('12,34,567');
    expect(formatPct(82.456)).toBe('82.5%');
    expect(formatKg(850)).toBe('850 kg');
    expect(formatKg(24000)).toBe('24.0 t');
  });

  it('formats dimensions, temperatures and durations', () => {
    expect(formatDims(5.9, 2.35, 2.39)).toBe('5.90 × 2.35 × 2.39 m');
    expect(formatTempC(-18)).toBe('−18.0 °C');
    expect(formatTempC(5.25)).toBe('5.3 °C');
    expect(formatTempRange(-25, -10)).toBe('−25 to −10 °C');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(65)).toBe('1 h 05 min');
  });
});
