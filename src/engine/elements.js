// SPDX-License-Identifier: Apache-2.0
/**
 * Elements as processes. Each one is a course of events set off by the collision, timed the way the real thing is, and
 * voiced with grains of the recording. Synthetic parts are limited to bubbles (water, mud), the collapse thumps of an
 * implosion and the charging tones, all tuned to the recording.
 */
import * as D from '../vendor/sfxworkbench/dsp/index.js';
import { SR, clamp, TAU, smooth, lerp, ms, peakOf, norm, even, filt, speed, saturate, piece } from './kit.js';

/* crack, body, sub, tail: how much of the plain hit stays when the element is fully up. build: length of the lead-in. */
export const ELEMENTS = {
  weapon: { name: 'Weapon', group: 'Plain', note: 'The hit itself, no element.', ring: 0.3 },
  fire: { name: 'Fire', group: 'Elements', note: 'Ignition whoomph, a turbulent roar, licks and pops.', crack: 0.3, body: 0.5, sub: 0.7, tail: 0.5, tailBright: 0.5 },
  frost: { name: 'Frost', group: 'Elements', note: 'Freezing runs through the sound from the top down: branching micro-cracks spread outward, stress creaks, big cracks chirp.', crack: 0.8, body: 0.5, sub: 0.45, tail: 0.35, tailBright: 1.6 },
  water: { name: 'Water', group: 'Elements', note: 'Slap, the cavity closing with a gulp, spray and falling drops.', crack: 0.5, body: 0.3, sub: 0.45, tail: 0.3 },
  mud: { name: 'Mud', group: 'Elements', note: 'A dull slap, sticky squelch, slow heavy bubbles, no spray.', crack: 0.16, body: 0.45, sub: 0.6, tail: 0.1, tailBright: 0.3 },
  air: { name: 'Air', group: 'Elements', note: 'A pressure blast and a gust that swirls and whistles past.', crack: 0.12, body: 0.25, sub: 0.6, tail: 0.6, build: 1.2 },
  lightning: { name: 'Lightning', group: 'Elements', note: 'Leader steps rush in, several return strokes, then thunder rolls.', crack: 1.1, body: 0.4, sub: 0.7, tail: 0.3 },
  electricity: { name: 'Electricity', group: 'Elements', note: 'A live current: the recording fired at mains-like rate, jumping and sputtering out.', crack: 0.7, body: 0.3, sub: 0.35, tail: 0.25 },
  overcharge: { name: 'Overcharge', group: 'States', note: 'Charges until it cannot hold, bursts, then the power sags away.', crack: 1, body: 0.75, sub: 1.1, tail: 0.5, build: 1.7 },
  overheat: { name: 'Overheat', group: 'States', note: 'Growing growl, steam venting with a rising whistle, metal ticking as it cools.', crack: 0.7, body: 0.65, sub: 0.7, tail: 0.4 },
  implosion: { name: 'Implosion', group: 'States', note: 'Everything is sucked in, a vacuum, a tight collapse and its rebounds.', crack: 0.3, body: 0.7, sub: 1, tail: 0.3, build: 1.5 },
  crystal: { name: 'Crystal', group: 'Magic', note: 'The first ice version: bright bells and glass splinters from the recording\'s resonances.', crack: 0.8, body: 0.4, sub: 0.6, tail: 0.6, tailBright: 1.9, ring: 0.95, shell: 2.1, shards: 30 },
  arcane: { name: 'Arcane', group: 'Magic', note: 'The recording\'s resonances pulled onto a chord.', crack: 0.8, body: 0.4, sub: 0.7, tail: 1, ring: 1.05 },
};

/* ---------- material and motion ---------- */

/** Smooth random control in 0..1 at `rate` changes a second. */
function wander(n, rate, R) { const o = new Float32Array(n), st = Math.max(2, SR / rate); let a = R(), b = R(), k = 0; for (let i = 0; i < n; i++) { if (i >= (k + 1) * st) { k++; a = b; b = R(); } const u = (i - k * st) / st; o[i] = a + (b - a) * u * u * (3 - 2 * u); } return o; }
/** Swept state-variable filter; f(i) in Hz. */
function sweep(x, type, f, q = 0.9) {
  const o = new Float32Array(x.length); let a = 0, b = 0, g = 0, k = 1 / q, d = 1;
  for (let i = 0; i < x.length; i++) { if ((i & 15) === 0) { g = Math.tan(Math.PI * clamp(f(i), 20, SR * 0.45) / SR); d = 1 / (1 + g * (g + k)); } const v1 = d * (a + g * (x[i] - b)), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; o[i] = type === 'band' ? v1 * k : type === 'low' ? v2 : x[i] - k * v1 - v2; }
  return o;
}
/** The recording as endless material: overlapping grains from its busy moments, at a playback rate. */
function bed(C, n, rate, R, glide = null) {
  const o = new Float32Array(n + ms(200)), G = ms(110), src = C.air;
  for (let at = -G / 2; at < n; at += G / 4) {
    const r = rate * (glide ? glide(clamp(at / n, 0, 1)) : 1) * (0.93 + 0.14 * R()), a0 = Math.min(C.grit[Math.floor(R() * C.grit.length)] + R() * ms(40), Math.max(0, src.length - G * r - 4));
    let e = 1e-9; for (let i = 0; i < G; i += 7) { const v = src[Math.floor(Math.max(0, a0) + i * r)] || 0; e += v * v; } const g = 0.1 / Math.sqrt(e / (G / 7));
    for (let i = 0; i < G; i++) { const q = Math.max(0, a0) + i * r, k = q | 0, j = Math.round(at + i); if (j < 0 || j >= o.length) continue; const s0 = src[k] || 0; o[j] += (s0 + ((src[k + 1] || 0) - s0) * (q - k)) * g * (0.5 - 0.5 * Math.cos(TAU * i / G)); }
  }
  return o.slice(0, n);
}
/** One short grain of a sharp moment, played at `rate`, lasting about `len` ms. */
function grain(C, R, len, rate) { const s = C.sparks[Math.floor(R() * C.sparks.length)], n = ms(len), o = new Float32Array(n), x = C.x; let pk = 1e-6; for (let i = 0; i < n; i++) { const q = s.at + i * rate, k = q | 0, a = x[k] || 0; o[i] = (a + ((x[k + 1] || 0) - a) * (q - k)) * Math.min(1, (i + 1) / 12) * Math.exp(-4 * i / n) * Math.min(1, (n - i) / 24); if (Math.abs(o[i]) > pk) pk = Math.abs(o[i]); } for (let i = 0; i < n; i++) o[i] /= pk; return o; }
/** Fracture noise comes in avalanches: each event may set off smaller ones close behind. rate(u) per second over dur s. */
function avalanche(R, dur, rate, branch = 0.55) {
  const ev = [], max = 900; let t = 0;
  while (t < dur && ev.length < max) { t += -Math.log(1 - 0.9999 * R()) / Math.max(0.5, rate(t / dur)); if (t >= dur) break; let a = Math.min(1, 0.09 * Math.pow(1 - 0.999 * R(), -0.65)), q = t; ev.push([q, a]); while (R() < branch && ev.length < max) { q += 0.0008 + 0.012 * R() * R(); a *= 0.45 + 0.5 * R(); ev.push([q, a]); } }
  return ev;
}
/** Bending waves in a plate: high frequencies travel faster, so a crack arrives as a falling chirp. T: delay at 1 kHz, s. */
function plateChirp(x, T) {
  const N = 2 ** Math.ceil(Math.log2(x.length + SR * T * 3.4)), fr = new Float64Array(N), fi = new Float64Array(N); fr.set(x); D.fft(fr, fi, false);
  let ph = 0; for (let k = 1; k < N / 2; k++) { const f = k * SR / N; ph -= TAU * T * Math.min(3, Math.sqrt(1000 / f)) * SR / N; const c = Math.cos(ph), s = Math.sin(ph), a = fr[k], b = fi[k]; fr[k] = a * c - b * s; fi[k] = a * s + b * c; fr[N - k] = fr[k]; fi[N - k] = -fi[k]; }
  D.fft(fr, fi, true); return Float32Array.from(fr);
}
/** A gas bubble: Minnaert pitch for its radius, rising as it nears the surface. */
function bubble(rMm, rise, len = 6) { const f = 3260 / rMm, d = 0.043 * f + 0.0014 * f ** 1.5, n = Math.min(ms(700), Math.round(len / d * SR)), o = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * f * (1 + Math.min(2.2, rise * d * t)) / SR; o[i] = Math.sin(ph) * Math.exp(-d * t) * Math.min(1, i / 40) * Math.min(1, (n - i) / 60); } return o; }

/** A stereo layer that many small events are written into, then levelled as one. */
function cloud(X, n) {
  const l = new Float32Array(n), r = new Float32Array(n);
  return { l, r, put(y, at, a, pan = 0) { const th = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = a * Math.cos(th) * Math.SQRT2, gr = a * Math.sin(th) * Math.SQRT2; at = Math.round(at); for (let i = Math.max(0, -at); i < y.length && at + i < n; i++) { l[at + i] += y[i] * gl; r[at + i] += y[i] * gr; } },
    out(name, at, level, gain) { if (peakOf(l) + peakOf(r) > 0) { even(l, level, r); X.add(name, l, at, gain, 0, r); } } };
}
const shape = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / x.length, i); return x; };
/** Attack-decay contour over 0..1: rises until `a`, then falls; ends at zero. */
const ad = (u, a, k) => (u < a ? Math.sin(Math.PI / 2 * u / a) : Math.exp(-k * (u - a) / (1 - a))) * Math.min(1, (1 - u) * 12);
const fold = (f, lo, hi) => { while (f > hi) f /= 2; while (f < lo) f *= 2; return f; };

/* ---------- lead-ins of their own: lightning, overcharge, implosion ---------- */

export function buildUp(X, n) {
  const { C, p, R } = X, g = 1.4 * p.lead;
  if (p.element === 'lightning') {
    const c = cloud(X, n); let t = n - ms(9), gap = 3; while (t > 0) { const u = t / n; c.put(filt(grain(C, R, 5, 1.6 + 1.2 * R()), 'highpass', 1200), t, (0.15 + 0.85 * u ** 2) * (0.4 + 0.6 * R()), (R() * 1.8 - 0.9) * (1 - u)); t -= ms(gap * (0.5 + R())); gap *= 1.17; }
    c.out('Leader', 0, 0.12, g); return true;
  }
  if (p.element === 'overcharge') {
    const c = cloud(X, n), gap = ms(26); let t = 0; while (t < n - gap) { const u = t / (n - gap), sag = u > 0.7 && R() < 0.12 ? 2.6 : 1; c.put(grain(C, R, 9, lerp(0.7, 2, u)), t, u ** 1.5 * (0.7 + 0.3 * R()), (R() - 0.5) * (1 - u) * 1.6); t += SR / lerp(24, 150, u * u) * sag * (0.94 + 0.12 * R()); }
    c.out('Charge pulses', 0, 0.12, g);
    const l = new Float32Array(n), r = new Float32Array(n), ms_ = [...C.modes].sort((a, b) => b.a - a.a).slice(0, 5), sh = wander(n, 26, R);
    ms_.forEach((m, k) => { const f0 = fold(m.f, 160, 900) * 0.6; let a = R() * 6, b = a; for (let i = 0; i < n - gap; i++) { const u = i / (n - gap), w = TAU * f0 * Math.pow(4.2, u ** 1.4) * (1 + 0.05 * u * (sh[i] - 0.5)) / SR; a += w; b += w * (1.004 + 0.002 * k); const e = u ** 2.4 * Math.min(1, (n - gap - i) / 60) / (k + 1.5); l[i] += Math.tanh(2 * Math.sin(a)) * e; r[i] += Math.tanh(2 * Math.sin(b)) * e; } });
    even(l, 0.11, r); X.add('Charge tone', l, 0, g, 0, r); return true;
  }
  if (p.element === 'implosion') {
    const gap = ms(lerp(40, 75, p.size)), m = n - gap, a = bed(C, m, 0.7, R, u => 0.55 * Math.pow(4, u ** 2)), b = bed(C, m, 0.7, R, u => 0.55 * Math.pow(4, u ** 2)), env = u => u ** 3.2 * Math.min(1, (1 - u) * 90);
    const A = sweep(a, 'low', i => lerp(250, 9000, (i / m) ** 2.2)), B = sweep(b, 'low', i => lerp(250, 9000, (i / m) ** 2.2));
    for (let i = 0; i < m; i++) { const u = i / m, w = 1 - u ** 1.5, mid = (A[i] + B[i]) / 2, s = (A[i] - B[i]) / 2 * w * 1.6; A[i] = (mid + s) * env(u); B[i] = (mid - s) * env(u); }
    even(A, 0.2, B); X.add('Collapse', A, 0, g, 0, B); return true;
  }
  return false;
}

/* ---------- the elements ---------- */

const PLAY = {
  fire(X, g, k) {
    const { C, p, R, at } = X, n = Math.round(SR * k * lerp(0.8, 2.8, 0.4 * p.size + 0.6 * p.tail));
    const w = ms(lerp(260, 620, p.size)), wh = s => shape(sweep(saturate(norm(bed(C, w, lerp(0.5, 0.28, p.size), R)), 3), 'low', i => 170 + 1100 * Math.exp(-i / w * 4) * Math.min(1, i / ms(30))), u => ad(u, 0.13, 5)); const a = wh(), b = wh(); even(a, 0.34, b); X.add('Whoomph', a, at, g, 0, b);
    const turb = () => { const s = wander(n, 2.8, R), f = wander(n, 13, R); return i => 0.12 + 1.6 * (0.25 + 0.75 * s[i]) ** 2 * (0.3 + 0.7 * f[i]) ** 2; };
    const roar = () => { const t = turb(); return shape(sweep(bed(C, n, 0.42, R), 'low', i => 300 + 1300 * t(i) * (1 - 0.6 * i / n)), (u, i) => t(i) * ad(u, 0.09, 3.6)); }; const c = roar(), d = roar(); even(c, 0.24, d); X.add('Roar', c, at + ms(20), g, 0, d);
    const lick = () => { const f = wander(n, 5, R), v = wander(n, 9, R); return shape(sweep(bed(C, n, 1.1, R), 'band', i => 700 * Math.pow(6, f[i]), 1.4), (u, i) => v[i] ** 3 * ad(u, 0.06, 3)); }; const e = lick(), h = lick(); even(e, 0.11, h); X.add('Licks', e, at + ms(30), g, 0, h);
    const q = cloud(X, n); for (const [t, v] of avalanche(R, n / SR, u => lerp(34, 7, u), 0.3)) q.put(filt(grain(C, R, 3 + 9 * R(), lerp(0.5, 1.5, R())), 'bandpass', lerp(700, 3200, R()), 0.8), t * SR, v * (1.1 - t * SR / n), R() * 1.6 - 0.8); q.out('Pops', at + ms(60), 0.13, g);
  },

  frost(X, g, k) {
    const { C, p, R, at, L, Rr } = X, T = k * lerp(0.4, 1.15, p.size), n = Math.round(SR * (T + 0.5 + 0.9 * p.tail));
    // the front: from the top of the spectrum down, everything it passes stops moving and stays as cold air
    const N = 1024, H = N / 4, B = N / 2 + 1, front = t => 17000 * Math.pow(260 / 17000, smooth(0.02, T, t) ** 0.8), hold = 0.18 + 0.5 * p.tail + 0.25 * p.size;
    [L, Rr].forEach(ch => {
      const seg = ch.slice(at - ms(4), Math.min(ch.length, at + n)), F = D.stft(seg, N), held = new Float32Array(B), since = new Float32Array(B).fill(-1), lit = new Float32Array(B).fill(1);
      const out = F.map((f, m) => { const t = m * H / SR, fz = front(t), re = Float64Array.from(f.re), im = Float64Array.from(f.im); for (let q = 0; q < B; q++) { const hz = q * SR / N, mg = Math.hypot(re[q], im[q]); if (since[q] < 0) { held[q] = Math.max(mg, held[q] * 0.88); if (hz > fz && t > 0.02) since[q] = t; else continue; } if (R() < 0.09) lit[q] = 2.4 * R() ** 2.2; const fade = Math.exp(-(t - since[q]) / hold), v = held[q] * lit[q] * fade * 0.7, a = R() * TAU, w = p.power * Math.min(1, (t - since[q]) / 0.03); re[q] = re[q] * (1 - w) + v * w * Math.cos(a); im[q] = im[q] * (1 - w) + v * w * Math.sin(a); } return { re, im }; });
      const y = D.istft(out, N, seg.length), fi = ms(3); for (let i = 0; i < seg.length; i++) { const w = Math.min(1, i / fi) * Math.min(1, (seg.length - i) / ms(30)); ch[at - ms(4) + i] += (y[i] - seg[i]) * w; }
    });
    // branching micro-cracks, denser as the front runs, spreading from the middle outwards
    const c = cloud(X, n), D1 = n / SR * 0.92; for (const [t, v] of avalanche(R, D1, u => 340 * (0.12 + smooth(0, 0.35, u)) * Math.exp(-3.6 * Math.max(0, u - T / D1 * 0.8)), 0.62)) { const w = smooth(0, T, t); c.put(filt(grain(C, R, 1.2 + 3.5 * R(), 1.6 + 3 * R()), 'highpass', lerp(2200, 5200, R())), t * SR, v, (R() < 0.5 ? -1 : 1) * w * (0.35 + 0.65 * R())); } c.out('Micro-cracks', at + ms(12), 0.15, g);
    // a few big cracks running away through the sheet: near ones snap, far ones chirp
    const s = cloud(X, n), big = Math.round(lerp(3, 8, p.size)); for (let j = 0; j < big; j++) { const u = (j + 0.6 * R()) / big, far = 0.15 + 0.85 * R(), y = filt(grain(C, R, 16, lerp(0.9, 1.7, R())), 'highpass', 500); s.put(norm(plateChirp(y, 0.003 + 0.022 * far * lerp(0.6, 1.3, p.size))), u * T * 1.05 * SR, lerp(1, 0.45, far), (R() * 2 - 1) * smooth(0, 0.5, u)); } s.out('Cracks', at + ms(35), 0.24, g);
    // stress creaks: stick and slip, the release rate climbing until it lets go
    const z = cloud(X, n); for (let j = 0; j < 3; j++) { let t = (0.12 + 0.3 * j + 0.15 * R()) * T, iv = 0.02 + 0.012 * R(); const end = t + lerp(0.09, 0.3, p.size * (0.5 + R() / 2)), t0 = t, f = lerp(500, 1500, R()), pan = R() * 1.4 - 0.7; while (t < end) { const u = (t - t0) / (end - t0); z.put(filt(grain(C, R, 7, 0.9), 'bandpass', f * (1 + 0.5 * u), 3), t * SR, Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)), pan); t += iv * (0.75 + 0.5 * R()); iv *= 0.94; } } z.out('Creaks', at, 0.13, g);
    const a = shape(filt(bed(C, n, 2.1, R), 'highpass', 5500, 0.7, true), (u, i) => smooth(0, T * 0.7, i / SR) * Math.exp(-Math.max(0, i / SR - T) / 0.25) * Math.min(1, (1 - u) * 8)), b = shape(filt(bed(C, n, 2.3, R), 'highpass', 5500, 0.7, true), (u, i) => smooth(0, T * 0.7, i / SR) * Math.exp(-Math.max(0, i / SR - T) / 0.25) * Math.min(1, (1 - u) * 8)); even(a, 0.05, b); X.add('Cold air', a, at, g, 0, b);
  },

  water(X, g, k) {
    const { C, p, R, at } = X, n = Math.round(SR * k * lerp(0.9, 2.3, 0.5 * p.size + 0.5 * p.tail));
    const w = ms(lerp(180, 520, p.size)), sheet = () => shape(sweep(bed(C, w, 0.9, R), 'low', i => 500 + 5500 * Math.exp(-i / w * 3.5)), u => ad(u, 0.03, 5)), a = sheet(), b = sheet(); even(a, 0.27, b); X.add('Slap', a, at, g, 0, b);
    const gulp = cloud(X, n), r = lerp(14, 42, p.size); gulp.put(bubble(r, 0.16, 7), ms(lerp(26, 75, p.size)), 1, 0); gulp.put(bubble(r * 0.62, 0.2), ms(lerp(60, 170, p.size)), 0.55, -0.2); gulp.put(bubble(r * 0.4, 0.2), ms(lerp(85, 240, p.size)), 0.35, 0.25); gulp.out('Gulp', at, 0.24, g);
    const s = cloud(X, n), N = Math.round(lerp(160, 460, p.size)); for (let j = 0; j < N; j++) { const t = 0.012 - Math.log(1 - 0.999 * R()) * lerp(0.07, 0.24, p.size), f = lerp(1500, 7000, R()); s.put(filt(grain(C, R, 3 + 9 * R(), lerp(0.7, 1.8, R())), 'bandpass', f, 1.1), t * SR, (0.2 + 0.8 * R() ** 2) * Math.exp(-t * 2), (R() * 2 - 1) * Math.min(1, 0.3 + t * 5)); } s.out('Spray', at + ms(8), 0.15, g);
    const d = cloud(X, n), M = Math.round(lerp(16, 60, 0.5 * p.size + 0.5 * p.tail)); for (let j = 0; j < M; j++) { const t = (0.1 + 0.85 * R() ** 0.8) * n / SR * 0.9, q = 0.7 + 4.8 * R() ** 2, pan = R() * 1.9 - 0.95, v = (0.15 + 0.85 * R() ** 2) * (1.05 - t * SR / n); d.put(bubble(q, 0.06 + 0.16 * R()), t * SR, v, pan); d.put(filt(grain(C, R, 2.5, 2), 'highpass', 2500), t * SR - 40, 0.35 * v, pan); } d.out('Drops', at, 0.11, g);
  },

  mud(X, g, k) {
    const { C, p, R, at } = X, n = Math.round(SR * k * lerp(0.7, 1.7, 0.6 * p.size + 0.4 * p.tail));
    const w = ms(lerp(110, 260, p.size)), a = shape(filt(norm(saturate(norm(bed(C, w, 0.35, R)), 2)), 'lowpass', 800, 0.7, true), u => ad(u, 0.05, 5)); even(a, 0.33); X.add('Splat', a, at, g, 0);
    // squelch: a sticky seal opening in small slips, heard through a mouth-like cavity that opens and closes
    const q = Math.round(n * 0.62), sq = new Float32Array(q); let t = ms(25); while (t < q) { const u = t / q, y = filt(grain(C, R, 26, 0.45 + 0.3 * R()), 'lowpass', 2600); for (let i = 0; i < y.length && t + i < q; i++) sq[t + i] += y[i] * (0.4 + 0.6 * R()); t += Math.round(SR / lerp(26, 75, Math.sin(Math.PI * u) ** 2) * (0.6 + 0.8 * R())); }
    const nz = bed(C, q, 0.6, R); for (let i = 0; i < q; i++) sq[i] += nz[i] * 0.8; const F = i => 230 + 620 * Math.sin(Math.PI * Math.min(1, i / q * 1.05)) ** 1.5, s1 = sweep(sq, 'band', F, 4), s2 = sweep(sq, 'band', i => F(i) * 2.7, 5); for (let i = 0; i < q; i++) s1[i] = (s1[i] + 0.5 * s2[i]) * ad(i / q, 0.3, 2.4); even(s1, 0.24); X.add('Squelch', s1, at + ms(18), g, 0);
    const b = cloud(X, n), N = Math.round(lerp(4, 9, p.size)); for (let j = 0; j < N; j++) { const u = 0.12 + 0.8 * (j + 0.7 * R()) / N; b.put(filt(bubble(lerp(9, 34, R() * (0.4 + 0.6 * p.size)), 0.22, 5), 'lowpass', 900), u * n, (0.4 + 0.6 * R()) * (1.1 - u), R() - 0.5); } b.out('Blub', at, 0.2, g);
    const s = cloud(X, n); for (let j = 0; j < 26; j++) { const u = 0.15 + 0.7 * R() ** 1.4; s.put(filt(grain(C, R, 10 + 14 * R(), 0.5), 'lowpass', lerp(600, 1600, R())), u * n, 0.2 + 0.8 * R() ** 2, R() * 1.7 - 0.85); } s.out('Spatter', at, 0.09, g);
  },

  air(X, g, k) {
    const { C, p, R, at } = X, n = Math.round(SR * k * lerp(0.7, 2.2, 0.5 * p.size + 0.5 * p.tail)), w = ms(lerp(120, 300, p.size));
    const a = shape(filt(saturate(norm(bed(C, w, 0.3, R)), 2), 'lowpass', 420, 0.7, true), u => ad(u, 0.07, 5)); even(a, 0.3); X.add('Pressure', a, at, g, 0);
    const gust = wander(n, 3.2, R), fl = wander(n, 11, R), top = lerp(4200, 1700, p.size), F = i => { const u = i / n; return lerp(280, top, Math.sin(Math.PI * Math.min(1, u * 1.25 + 0.16)) ** 2 * (0.65 + 0.5 * gust[i])) + 90; };
    const e = (u, i) => ad(u, 0.1, 3) * (0.35 + 0.65 * gust[i]) * (0.6 + 0.4 * fl[i]), l = shape(sweep(bed(C, n, 0.8, R), 'band', F, 1.1), e), r = shape(sweep(bed(C, n, 0.8, R), 'band', F, 1.1), e);
    const wl = bed(C, n, 1, R), w1 = sweep(sweep(wl, 'band', i => F(i) * 1.9, 24), 'band', i => F(i) * 1.9, 14), w2 = sweep(sweep(wl, 'band', i => F(i) * 2.84, 28), 'band', i => F(i) * 2.84, 14); for (let i = 0; i < n; i++) w1[i] = (w1[i] + 0.6 * w2[i]) * e(i / n, i); even(l, 0.27, r); even(w1, 0.045);
    let ph = R() * 6; const side = R() < 0.5 ? -1 : 1; for (let i = 0; i < n; i++) { const u = i / n; ph += TAU * lerp(3.4, 1.1, u) / SR * side; const pan = 0.65 * Math.sin(ph) * Math.min(1, u * 5), A = l[i] + w1[i], Bq = r[i] + w1[i]; l[i] = A * Math.sqrt(1 - pan); r[i] = Bq * Math.sqrt(1 + pan); } X.add('Gust', l, at, g, 0, r);
  },

  lightning(X, g, k) {
    const { C, p, R, at } = X, n = Math.round(SR * k * lerp(1.1, 3, 0.4 * p.size + 0.6 * p.tail));
    const c = cloud(X, n); let t = 0; const S = 2 + Math.round(2 * p.force); for (let j = 0; j < S; j++) { const v = j ? 0.75 * Math.pow(0.72, j - 1) * (0.7 + 0.5 * R()) : 0.7, y = saturate(grain(C, R, 34, lerp(0.8, 1.3, R())), 7), z = shape(filt(bed(C, ms(80), 1.9, R), 'highpass', 2600), u => Math.exp(-6 * u) * Math.min(1, u * 40)); norm(z); c.put(y, t, v, (R() - 0.5) * 0.7); c.put(z, t, 0.55 * v, (R() - 0.5) * 1.2); t += ms(lerp(34, 85, R())); } c.out('Strokes', at + ms(3), 0.33, g);
    const b = cloud(X, n); let q = ms(6), iv = 7; while (q < ms(560)) { b.put(filt(grain(C, R, 5, 1.3 + 1.3 * R()), 'highpass', 1500), q, Math.exp(-q / ms(210)) * (0.3 + 0.7 * R() ** 2), R() * 1.8 - 0.9); q += ms(iv * (0.4 + 1.2 * R())); iv *= 1.05; } b.out('Branches', at, 0.17, g);
    const th = cloud(X, n), M = Math.round(lerp(12, 34, p.tail)), T = n / SR; for (let j = 0; j < M; j++) { const clump = Math.floor(R() * 4) / 4, u = clamp(0.03 + 0.7 * (clump * 0.8 + 0.25 * R() ** 2), 0, 0.85), s = C.bodies[Math.floor(R() * C.bodies.length)], y = filt(speed(piece(C.xa, s.at, ms(130), ms(60)), lerp(0.4, 0.17, p.size)), 'lowpass', lerp(1500, 190, Math.sqrt(u)), 0.7, true); norm(y); th.put(shape(y, v => Math.min(1, v * 14) * Math.min(1, (1 - v) * 3)), u * T * SR, (0.4 + 0.6 * R()) * Math.pow(1 - u, 1.2), R() * 1.5 - 0.75); } th.out('Thunder', at + ms(50), 0.26, g * (0.5 + 0.6 * p.tail));
  },

  electricity(X, g, k, o = {}) {
    const { C, p, R, at } = X, n = Math.round(SR * k * (o.sec || lerp(0.55, 1.7, 0.4 * p.size + 0.6 * p.tail))), f0 = fold(C.key, 78, 150), gate = wander(n, 9, R), slow = wander(n, 2.2, R), l = new Float32Array(n), r = new Float32Array(n);
    let t = 0, sign = 1, f = f0, hold = 0; const gr = Array.from({ length: 12 }, () => grain(C, R, 4.5, 0.9 + 1.3 * R())); let y = gr[0];
    const on = i => { const u = i / n, th = 0.24 + 0.5 * u ** 1.5; return smooth(th - 0.06, th + 0.12, gate[i] * 0.75 + 0.35 * (1 - u)); };
    while (t < n) { const i = t | 0, u = i / n; if (i > hold) { hold = i + ms(30 + 120 * R()); f = f0 * [1, 1, 1, 1.5, 2, 0.75][Math.floor(R() * 6)] * (o.fall ? lerp(1.6, 0.6, u) : 1); y = gr[Math.floor(R() * 12)]; } const v = on(i) * (0.75 + 0.25 * R()) * Math.min(1, (1 - u) * 6) * (1 - 0.5 * u), pn = 0.7 * (slow[i] - 0.5); for (let j = 0; j < y.length && i + j < n; j++) { l[i + j] += sign * y[j] * v * (1 - pn); r[i + j] += sign * y[j] * v * (1 + pn); } sign = -sign; t += SR / (2 * f) * (0.97 + 0.06 * R()); }
    for (const c of [l, r]) { const m = filt(c, 'peaking', 1900, 0.9), h = filt(m, 'highpass', 90); for (let i = 0; i < n; i++) c[i] = Math.tanh(1.6 * h[i]); } even(l, 0.25, r); X.add('Current', l, at + ms(10), g, 0, r);
    const z = shape(filt(bed(C, n, 2, R), 'highpass', 4500, 0.7, true), (u, i) => on(i) * (1 - u) * (0.4 + 0.6 * Math.abs(Math.sin(Math.PI * f0 * i / SR)))); even(z, 0.075); X.add('Fizz', z, at + ms(10), g, 0);
    const s = cloud(X, n); for (const [q, v] of avalanche(R, n / SR, u => 45 * (1 - 0.7 * u), 0.7)) s.put(filt(grain(C, R, 3, 1.6 + 2 * R()), 'highpass', 3000), q * SR, v, R() * 1.8 - 0.9); s.out('Sparks', at + ms(15), 0.12, g);
  },

  overcharge(X, g, k) {
    const { C, p, R, at } = X; PLAY.electricity(X, g * 0.85, k, { sec: lerp(0.4, 0.8, p.size), fall: true });
    const n = Math.round(SR * k * lerp(0.7, 2, 0.5 * p.size + 0.5 * p.tail)), l = new Float32Array(n), r = new Float32Array(n), sh = wander(n, 17, R);
    [...C.modes].sort((a, b) => b.a - a.a).slice(0, 5).forEach((m, j) => { const f0 = fold(m.f, 200, 1100); let a = 0, b = 1; for (let i = 0; i < n; i++) { const u = i / n, w = TAU * f0 * (0.12 + 0.88 * Math.exp(-3.4 * u)) * (1 + 0.04 * (sh[i] - 0.5)) / SR; a += w; b += w * 1.005; const e = (1 - u) ** 1.8 * Math.min(1, i / ms(25)) * (0.6 + 0.4 * sh[i]) / (j + 1.4); l[i] += Math.tanh(2.5 * Math.sin(a)) * e; r[i] += Math.tanh(2.5 * Math.sin(b)) * e; } });
    even(l, 0.15, r); X.add('Power down', l, at + ms(20), g, 0, r);
  },

  overheat(X, g, k) {
    const { C, p, R, at } = X, n = Math.round(SR * k * lerp(1.1, 2.9, 0.4 * p.size + 0.6 * p.tail)), hot = Math.round(n * 0.62);
    const gr = bed(C, hot, 0.3, R), rough = fold(C.key, 45, 90); norm(gr); const G = new Float32Array(hot); for (let i = 0; i < hot; i++) { const u = i / hot; G[i] = Math.tanh(gr[i] * lerp(1.5, 16, u)) * (1 - 0.75 * u * (0.5 + 0.5 * Math.sin(TAU * rough * (i / SR + 0.12 * u)))) * Math.sin(Math.PI * Math.min(1, u * 0.98 + 0.02)) ** 0.7; } const g2 = filt(filt(G, 'lowpass', 1100), 'highpass', 85); even(g2, 0.2); X.add('Growl', g2, at + ms(12), g, 0);
    const st = () => { const f = wander(n, 14, R), v = (u, i) => smooth(0.06, 0.32, u) * (u < 0.62 ? 1 : Math.exp(-9 * (u - 0.62))) * (0.75 + 0.25 * f[i]) * Math.min(1, (1 - u) * 10); return [shape(filt(bed(C, n, 1.7, R), 'highpass', 2600, 0.7, true), v), v]; }, [a, v] = st(), [b] = st(), wh = bed(C, n, 1.2, R), wf = i => 1500 * Math.pow(2, 1.15 * smooth(0.08, 0.6, i / n) - 0.9 * smooth(0.62, 1, i / n)), w1 = sweep(sweep(wh, 'band', wf, 34), 'band', wf, 20); for (let i = 0; i < n; i++) w1[i] *= v(i / n, i); even(a, 0.13, b); even(w1, 0.06); for (let i = 0; i < n; i++) { a[i] += w1[i]; b[i] += w1[i]; } X.add('Steam', a, at + ms(30), g, 0, b);
    const c = cloud(X, n); let t = 0.3 * n, iv = 20; while (t < n * 0.97) { const m = C.modes[Math.floor(R() * C.modes.length)], fq = clamp(m.f * 1.3, 700, 6500), y = grain(C, R, 18, 1.2), q = filt(y, 'bandpass', fq, 9); norm(q); c.put(q, t, (0.35 + 0.65 * R()) * (1.1 - t / n), R() * 1.2 - 0.6); t += ms(iv * (0.6 + 0.8 * R())); iv *= 1.16; } c.out('Cooling ticks', at, 0.13, g);
  },

  implosion(X, g, k) {
    const { C, p, R, at } = X, n = ms(1100); const c = cloud(X, n); let t = 0, v = 1, gap = lerp(105, 210, p.size);
    for (let j = 0; j < 5; j++) { const L = ms(lerp(60, 130, p.size) * Math.pow(0.86, j)), f0 = lerp(95, 42, p.size) * Math.pow(1.22, j), y = new Float32Array(L); let ph = 0; for (let i = 0; i < L; i++) { const u = i / L; ph += TAU * f0 * (1 + 1.5 * u * u) / SR; y[i] = Math.sin(ph) * Math.sin(Math.PI * Math.pow(u, 0.45)) ; } c.put(y, t, v); const s = C.bodies[Math.floor(R() * C.bodies.length)], b = filt(speed(piece(C.x, s.at, ms(70), ms(22)), 0.45), 'lowpass', 2200); norm(b); c.put(b, t, 0.7 * v, (R() - 0.5) * 0.3 * j); t += ms(gap); gap *= 0.68; v *= 0.6; }
    c.out('Collapse and rebounds', at + ms(2), 0.36, g);
    const m = Math.round(SR * k * lerp(0.35, 0.9, p.size)), a = shape(sweep(bed(C, m, 0.8, R), 'low', i => lerp(1800, 160, i / m)), u => ad(u, 0.25, 3)), b = shape(sweep(bed(C, m, 0.8, R), 'low', i => lerp(1800, 160, i / m)), u => ad(u, 0.25, 3)); even(a, 0.1, b); X.add('Air rushing back', a, at + ms(90), g, 0, b);
  },
};

/** Run the element where the energy went: into the target (land), off the guard (shorter, brighter), or smothered. */
export function play(X) {
  const { p, O, land, T0, total } = X, fn = PLAY[p.element]; if (!fn) return;
  const sum = O.pass + O.back + O.held || 1, held = O.held / sum, back = O.broke ? 0 : O.back / sum, eL = new Float32Array(total), eR = new Float32Array(total), marks = [];
  const add = (name, x, at, gain, pan = 0, y = null) => { const b = y || x; for (let i = 0; i < x.length && at + i < total; i++) { eL[at + i] += x[i] * gain; eR[at + i] += b[i] * gain; } marks.push([name, at, x.length, gain]); };
  const g = 1.15 * p.power * (0.45 + 0.55 * p.force) * (1 - 0.35 * back - 0.45 * held), k = 1 - 0.35 * back - 0.5 * held;
  fn({ ...X, add, at: Math.max(land, T0) }, g, k);
  // a hard guard throws the element back thin; a soft one closes over it
  const tone = c => { let y = c; if (back > 0.05) { const h = filt(c, 'highpass', 420); y = c.map((v, i) => lerp(v, h[i], back)); } if (held > 0.05) { const q = sweep(y, 'low', i => (i < T0 ? 18000 : 250 + 12000 * Math.exp(-(i - T0) / SR / 0.16))); y = y.map((v, i) => lerp(v, q[i], Math.min(1, held * 1.1))); } return y; };
  const a = tone(eL), b = tone(eR); X.add('*', a, 0, 1, 0, b, marks);
}
