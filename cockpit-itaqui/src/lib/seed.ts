/** PRNG deterministico (mulberry32) — mesmo dataset em server e client, sem hydration mismatch. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(r: () => number, arr: readonly T[]): T {
  return arr[Math.floor(r() * arr.length) % arr.length];
}

export function between(r: () => number, min: number, max: number) {
  return min + r() * (max - min);
}

export function intBetween(r: () => number, min: number, max: number) {
  return Math.floor(between(r, min, max + 1));
}

/** Ruido gaussiano aproximado, centrado em 0. */
export function gauss(r: () => number, sigma = 1) {
  return (r() + r() + r() + r() - 2) * sigma;
}
