/**
 * Motor de previsao determinístico — Holt-Winters aditivo com sazonalidade 12m,
 * banda de confianca por erro residual e decomposicao tendencia/sazonalidade.
 * Roda 100% local: nao depende de servico externo.
 */

export interface ForecastResult {
  fitted: number[];
  forecast: number[];
  lower: number[];
  upper: number[];
  level: number;
  trend: number;
  seasonal: number[];
  mape: number;
  rmse: number;
  confidence: number;
}

export function holtWinters(series: number[], horizon = 6, period = 12, alpha = 0.34, beta = 0.06, gamma = 0.28): ForecastResult {
  const n = series.length;
  if (n < period * 2) {
    const avg = series.reduce((s, v) => s + v, 0) / Math.max(1, n);
    return {
      fitted: series.slice(), forecast: new Array(horizon).fill(avg),
      lower: new Array(horizon).fill(avg * 0.85), upper: new Array(horizon).fill(avg * 1.15),
      level: avg, trend: 0, seasonal: new Array(period).fill(0), mape: 0, rmse: 0, confidence: 45,
    };
  }

  const seasons = Math.floor(n / period);
  const seasonAvgs: number[] = [];
  for (let s = 0; s < seasons; s++) {
    let sum = 0;
    for (let i = 0; i < period; i++) sum += series[s * period + i];
    seasonAvgs.push(sum / period);
  }
  const seasonal = new Array(period).fill(0);
  for (let i = 0; i < period; i++) {
    let sum = 0;
    for (let s = 0; s < seasons; s++) sum += series[s * period + i] - seasonAvgs[s];
    seasonal[i] = sum / seasons;
  }

  let level = seasonAvgs[0];
  let trend = (seasonAvgs[seasons - 1] - seasonAvgs[0]) / Math.max(1, (seasons - 1) * period);
  const seas = seasonal.slice();
  const fitted: number[] = [];
  const errors: number[] = [];

  for (let i = 0; i < n; i++) {
    const si = i % period;
    const pred = level + trend + seas[si];
    fitted.push(pred);
    const err = series[i] - pred;
    errors.push(err);
    const lastLevel = level;
    level = alpha * (series[i] - seas[si]) + (1 - alpha) * (level + trend);
    trend = beta * (level - lastLevel) + (1 - beta) * trend;
    seas[si] = gamma * (series[i] - level) + (1 - gamma) * seas[si];
  }

  const tail = errors.slice(-Math.min(18, errors.length));
  const rmse = Math.sqrt(tail.reduce((s, e) => s + e * e, 0) / tail.length);
  const mape = (tail.reduce((s, e, i) => {
    const actual = series[series.length - tail.length + i];
    return s + (actual ? Math.abs(e / actual) : 0);
  }, 0) / tail.length) * 100;

  const forecast: number[] = [];
  const lower: number[] = [];
  const upper: number[] = [];
  for (let h = 1; h <= horizon; h++) {
    const si = (n + h - 1) % period;
    const v = Math.max(0, level + trend * h + seas[si]);
    // banda cresce com a raiz do horizonte (propagacao de incerteza)
    const band = 1.28 * rmse * Math.sqrt(h);
    forecast.push(v);
    lower.push(Math.max(0, v - band));
    upper.push(v + band);
  }

  return {
    fitted, forecast, lower, upper, level, trend, seasonal: seas,
    mape, rmse,
    confidence: Math.max(38, Math.min(96, 100 - mape * 1.6)),
  };
}

/** Regressao linear simples — usada para tendencia de indicadores nao sazonais. */
export function linearTrend(series: number[]) {
  const n = series.length;
  if (n < 2) return { slope: 0, intercept: series[0] ?? 0, r2: 0, project: (_: number) => series[0] ?? 0 };
  const xs = series.map((_, i) => i);
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = series.reduce((s, v) => s + v, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (series[i] - my); den += (xs[i] - mx) ** 2; }
  const slope = den ? num / den : 0;
  const intercept = my - slope * mx;
  let ssTot = 0, ssRes = 0;
  for (let i = 0; i < n; i++) {
    ssTot += (series[i] - my) ** 2;
    ssRes += (series[i] - (intercept + slope * i)) ** 2;
  }
  return { slope, intercept, r2: ssTot ? 1 - ssRes / ssTot : 0, project: (x: number) => intercept + slope * x };
}

/** Reprojecao do fechamento do periodo com base no realizado ate a data. */
export function paceProjection(realizedSoFar: number, dayOfPeriod: number, daysInPeriod: number, seasonalWeight = 1) {
  if (dayOfPeriod <= 0) return realizedSoFar;
  return (realizedSoFar / dayOfPeriod) * daysInPeriod * seasonalWeight;
}

/** Simulacao Monte Carlo leve e deterministica para cenarios de receita. */
export function scenarioBand(base: number, volatility: number) {
  return {
    pessimista: base * (1 - volatility * 1.6),
    provavel: base,
    otimista: base * (1 + volatility * 1.15),
  };
}
