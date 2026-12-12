/**
 * Streaming anomaly detection with an EWMA mean and EWMA variance.
 *
 *   μ_t  = λ x_t + (1 − λ) μ_{t−1}
 *   σ²_t = λ (x_t − μ_{t−1})² + (1 − λ) σ²_{t−1}
 *   z_t  = (x_t − μ_{t−1}) / σ_{t−1}
 *
 * A point is anomalous when |z| exceeds the threshold. The z-score uses the state *before* the
 * point, so an outlier cannot hide itself. Anomalous points update the state with a reduced weight
 * so a single spike does not inflate the baseline.
 */

export interface AnomalyOptions {
  lambda?: number;
  threshold?: number;
  /** Points used to warm up the baseline before any alarm is raised. */
  warmup?: number;
  /** Floor for σ so a perfectly flat stream does not alarm on tiny noise. */
  minSigma?: number;
}

export interface Anomaly {
  index: number;
  value: number;
  expected: number;
  z: number;
}

export function ewma(xs: number[], lambda = 0.2): number[] {
  const out: number[] = [];
  let m = xs[0] ?? 0;
  for (const x of xs) {
    m = lambda * x + (1 - lambda) * m;
    out.push(m);
  }
  return out;
}

export function detectAnomalies(xs: number[], o: AnomalyOptions = {}): Anomaly[] {
  const lambda = o.lambda ?? 0.2;
  const threshold = o.threshold ?? 3;
  const warmup = Math.max(2, o.warmup ?? 10);
  const minSigma = o.minSigma ?? 1e-6;
  if (xs.length <= warmup) return [];
  // Warm-up: plain mean and variance.
  const head = xs.slice(0, warmup);
  let mu = head.reduce((a, b) => a + b, 0) / warmup;
  let v = head.reduce((a, b) => a + (b - mu) ** 2, 0) / (warmup - 1);
  const out: Anomaly[] = [];
  for (let i = warmup; i < xs.length; i++) {
    const x = xs[i]!;
    const sigma = Math.max(minSigma, Math.sqrt(v));
    const z = (x - mu) / sigma;
    const anomalous = Math.abs(z) > threshold;
    if (anomalous) out.push({ index: i, value: x, expected: mu, z });
    const w = anomalous ? lambda / 4 : lambda;
    const r = x - mu;
    mu += w * r;
    v = w * r * r + (1 - w) * v;
  }
  return out;
}
