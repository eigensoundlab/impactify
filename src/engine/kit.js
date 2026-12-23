// SPDX-License-Identifier: Apache-2.0
/** Small shared helpers of Impactify. Pure. */
import * as D from '../vendor/sfxworkbench/dsp/index.js';

export const SR = 48000;
export const { clamp, TAU } = D;
export const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
export const lerp = (a, b, u) => a + (b - a) * u;
export const ms = v => Math.round(v * SR / 1000);
export const peakOf = x => { let m = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; };
export const norm = (x, to = 1) => { const p = peakOf(x); if (p > 0) for (let i = 0; i < x.length; i++) x[i] *= to / p; return x; };
/** Scale so the loudest 40 ms (K-weighted) reach `to`, with the peak held at or below 1.6. Makes layers comparable. */
export const even = (x, to = 0.3, y = null) => {
  const all = y ? [x, y] : [x], W = Math.min(x.length, ms(40)); let best = 0;
  for (const c of all) { const k = D.kWeight(c, SR); let s = 0; for (let i = 0; i < c.length; i++) { s += k[i] * k[i]; if (i >= W) s -= k[i - W] * k[i - W]; if (s > best) best = s; } }
  const pk = Math.max(...all.map(peakOf)), g = best > 0 ? Math.min(to / Math.sqrt(best / W), 1.6 / pk) : 0;
  for (const c of all) for (let i = 0; i < c.length; i++) c[i] *= g;
  return x;
};
export const filt = (x, type, f, q = 0.707, twice = false) => { const c = D.biquad(type, f, q, SR), y = D.runBiquad(x, c); return twice ? D.runBiquad(y, c) : y; };
export const speed = (x, r) => D.varispeed([x], typeof r === 'function' ? r : () => r)[0];

/** Saturation with first-order antiderivative antialiasing (tanh). */
export function saturate(x, drive) {
  const y = new Float32Array(x.length), F = u => { const a = Math.abs(u); return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2; };
  let u0 = 0, f0 = 0;
  for (let i = 0; i < x.length; i++) { const u = x[i] * drive, f = F(u), d = u - u0; y[i] = Math.abs(d) < 1e-4 ? Math.tanh((u + u0) / 2) : (f - f0) / d; u0 = u; f0 = f; }
  return y;
}
/** The part of saturate(sum, drive) that belongs to x, one of the signals adding up to sum: the shares add up to the whole. */
export function saturateShare(x, sum, drive) {
  const whole = saturate(sum, drive), y = new Float32Array(x.length); let s0 = 0, x0 = 0;
  for (let i = 0; i < x.length; i++) {
    const m = (sum[i] + s0) * drive / 2, d = Math.abs(sum[i] - s0) * drive / 2, w = Math.abs(m) > 1e-3 ? whole[i] / m : d > 1e-4 ? Math.tanh(d) / d : 1;
    y[i] = w * (x[i] + x0) * drive / 2; s0 = sum[i]; x0 = x[i];
  }
  return y;
}
/** A piece of x from sample a, `len` samples, with a 0.5 ms fade in and a decay to silence at the end. */
export function piece(x, a, len, decay = 0) {
  const n = Math.max(16, Math.min(len, x.length - a)), o = new Float32Array(n), fi = ms(0.5), fo = Math.round(n * 0.35);
  for (let i = 0; i < n; i++) o[i] = (x[a + i] || 0) * Math.min(1, (i + 1) / fi) * (i > n - fo ? (n - i) / fo : 1) * (decay ? Math.exp(-i / decay) : 1);
  return o;
}
