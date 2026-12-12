/** Formatting helpers: ₹ (Indian grouping), metric units, percentages, dates. */

const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const num = (digits: number) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** ₹12,34,567 (no decimals by default). */
export function formatInr(value: number, decimals: 0 | 2 = 0): string {
  return (decimals === 2 ? inr2 : inr0).format(value);
}

/** Compact Indian units: ₹4.2 L, ₹1.3 Cr, ₹950. */
export function formatInrCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)} Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)} L`;
  if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3)} K`;
  return `${sign}₹${Math.round(abs)}`;
}

function trim(v: number): string {
  return v >= 100 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, '');
}

/** Plain number with Indian grouping. */
export function formatNumber(value: number, decimals = 0): string {
  return num(decimals).format(value);
}

export function formatPct(value: number, decimals = 1): string {
  return `${num(decimals).format(value)}%`;
}

export function formatKg(value: number, decimals = 0): string {
  if (Math.abs(value) >= 1000 && decimals === 0) return `${num(1).format(value / 1000)} t`;
  return `${num(decimals).format(value)} kg`;
}

export function formatM(value: number, decimals = 2): string {
  return `${num(decimals).format(value)} m`;
}

export function formatM3(value: number, decimals = 2): string {
  return `${num(decimals).format(value)} m³`;
}

/** 5.90 × 2.35 × 2.39 m */
export function formatDims(l: number, w: number, h: number): string {
  return `${l.toFixed(2)} × ${w.toFixed(2)} × ${h.toFixed(2)} m`;
}

export function formatTempC(value: number, decimals = 1): string {
  // U+2212 minus sign reads better than a hyphen next to a degree symbol.
  const s = num(decimals).format(Math.abs(value));
  return `${value < 0 ? '−' : ''}${s} °C`;
}

export function formatTempRange(minC: number, maxC: number): string {
  const f = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v)}`;
  return `${f(minC)} to ${f(maxC)} °C`;
}

/** 1 h 05 min, 45 min */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  return `${h} h ${String(r).padStart(2, '0')} min`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Seconds as m:ss, or "1 h 05 min" from an hour up. */
export function formatMmss(seconds: number): string {
  const a = Math.max(0, Math.round(seconds));
  const h = Math.floor(a / 3600);
  const m = Math.floor((a % 3600) / 60);
  const sec = a % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m}:${String(sec).padStart(2, '0')}`;
}
