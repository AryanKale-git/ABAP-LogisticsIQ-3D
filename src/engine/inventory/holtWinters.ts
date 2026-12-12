/**
 * Additive Holt-Winters (triple exponential smoothing) for daily demand with a weekly season.
 *
 *   level_t  = α (y_t − s_{t−m}) + (1 − α)(level_{t−1} + trend_{t−1})
 *   trend_t  = β (level_t − level_{t−1}) + (1 − β) trend_{t−1}
 *   season_t = γ (y_t − level_t) + (1 − γ) s_{t−m}
 *   ŷ_{t+h}  = level_t + h·trend_t + s_{t−m+((h−1) mod m)+1}
 *
 * Parameters are chosen by a small deterministic grid search that minimises the one-step-ahead
 * squared error. Forecasts are clamped at zero (demand cannot be negative).
 */

export interface HwParams {
  alpha: number;
  beta: number;
  gamma: number;
}

export interface HwFit {
  params: HwParams;
  /** One-step-ahead fitted values, same length as the input (first season = naive). */
  fitted: number[];
  /** Residuals y − fitted after the first season. */
  residuals: number[];
  level: number;
  trend: number;
  /** Last m seasonal indices, aligned so season[0] belongs to the day after the series ends. */
  season: number[];
  sse: number;
}

const ALPHAS = [0.05, 0.1, 0.2, 0.3, 0.5, 0.7];
const BETAS = [0, 0.02, 0.05, 0.1];
const GAMMAS = [0.05, 0.1, 0.2, 0.35];

function run(y: number[], m: number, p: HwParams): HwFit {
  const n = y.length;
  // Initialise from the first two seasons.
  const first = y.slice(0, m);
  const second = y.slice(m, 2 * m);
  const mean1 = first.reduce((a, b) => a + b, 0) / m;
  const mean2 = second.length === m ? second.reduce((a, b) => a + b, 0) / m : mean1;
  let level = mean1;
  let trend = (mean2 - mean1) / m;
  const s = first.map((v) => v - mean1);
  const fitted: number[] = first.slice();
  const residuals: number[] = [];
  let sse = 0;
  for (let t = m; t < n; t++) {
    const st = s[t - m]!;
    const yhat = level + trend + st;
    fitted.push(yhat);
    const e = y[t]! - yhat;
    residuals.push(e);
    sse += e * e;
    const prevLevel = level;
    level = p.alpha * (y[t]! - st) + (1 - p.alpha) * (level + trend);
    trend = p.beta * (level - prevLevel) + (1 - p.beta) * trend;
    s.push(p.gamma * (y[t]! - level) + (1 - p.gamma) * st);
  }
  return { params: p, fitted, residuals, level, trend, season: s.slice(-m), sse };
}

export function fitHoltWinters(y: number[], m = 7): HwFit {
  if (y.length < 2 * m) throw new Error(`Holt-Winters needs at least ${2 * m} points`);
  let best: HwFit | null = null;
  for (const alpha of ALPHAS)
    for (const beta of BETAS)
      for (const gamma of GAMMAS) {
        const f = run(y, m, { alpha, beta, gamma });
        if (!best || f.sse < best.sse) best = f;
      }
  return best!;
}

export function forecastHw(fit: HwFit, horizon: number): number[] {
  const m = fit.season.length;
  return Array.from({ length: horizon }, (_, i) =>
    Math.max(0, fit.level + (i + 1) * fit.trend + fit.season[i % m]!),
  );
}

/**
 * Mean absolute percentage error over days with non-zero demand (zero days would divide by zero).
 * Returns null when there are none.
 */
export function mape(actual: number[], forecast: number[]): number | null {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < actual.length; i++) {
    const a = actual[i]!;
    if (a > 0) {
      sum += Math.abs(a - (forecast[i] ?? 0)) / a;
      n++;
    }
  }
  return n ? (sum / n) * 100 : null;
}

export interface SkuForecast {
  fit: HwFit;
  /** Forecast for the next `horizon` days. */
  forecast: number[];
  /** Hold-out backtest: model fitted without the last `holdout` days, then compared. */
  backtest: { forecast: number[]; actual: number[]; mapePct: number | null };
  /** Std-dev of one-step residuals (units/day), used for safety stock. */
  sigma: number;
}

export function forecastSku(daily: number[], horizon = 28, holdout = 14, m = 7): SkuForecast {
  const fit = fitHoltWinters(daily, m);
  const train = daily.slice(0, daily.length - holdout);
  const actual = daily.slice(daily.length - holdout);
  const bt = forecastHw(fitHoltWinters(train, m), holdout);
  const r = fit.residuals;
  const mean = r.reduce((a, b) => a + b, 0) / Math.max(1, r.length);
  const sigma = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, r.length - 1));
  return {
    fit,
    forecast: forecastHw(fit, horizon),
    backtest: { forecast: bt, actual, mapePct: mape(actual, bt) },
    sigma,
  };
}
