// Timing helpers shared by the timeline and every motion component.
// Written from the underlying maths for this project (no code from other video frameworks).

export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const clamp01 = (x: number) => clamp(x, 0, 1);
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Slow–fast–slow (cubic). */
export const ease = (x: number) => { const t = clamp01(x); return t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; };
/** Fast start, soft landing (cubic). */
export const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
/** Hermite smoothstep. */
export const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

/** Piecewise-linear map: `ramp(f, [0, 10, 20], [0, 1, 0])`. Holds the first/last value outside the range. */
export function ramp(x: number, from: number[], to: number[], easing?: (p: number) => number): number {
  if (x <= from[0]) return to[0];
  const last = from.length - 1;
  if (x >= from[last]) return to[last];
  let i = 0;
  while (i < last - 1 && x > from[i + 1]) i++;
  const p = (x - from[i]) / Math.max(1e-9, from[i + 1] - from[i]);
  return mix(to[i], to[i + 1], easing ? easing(p) : p);
}

export type SpringConfig = { damping?: number; stiffness?: number; mass?: number };

/** Position at time `t` (s) of a damped spring released at 0 with rest position 1 (closed-form solution). */
export function springAt(t: number, { damping = 10, stiffness = 100, mass = 1 }: SpringConfig = {}): number {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const z = damping / (2 * Math.sqrt(stiffness * mass));
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
  }
  // more damping than critical doesn't slow it down further: `damping: 200` is the usual way to ask for "no bounce"
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

/** Seconds until the spring stays within 0.5 % of its rest position. */
export function springSettle(cfg: SpringConfig = {}): number {
  let end = 0;
  for (let t = 0; t < 12; t += 1 / 60) if (Math.abs(springAt(t, cfg) - 1) > 0.005) end = t;
  return end + 1 / 60;
}

/** Repeatable pseudo-random number in [0, 1) for a string or number seed. */
export function random(seed: string | number): number {
  const s = String(seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Same idea for plain numeric seeds (kept from the first templates so their layouts don't change). */
export const rand = (seed: number) => { const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
