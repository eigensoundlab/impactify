// SPDX-License-Identifier: Apache-2.0
/**
 * Impactify: one recording, one collision, and an energy balance that decides the outcome.
 *
 * 1. cast()    splits the recording into tonal, transient and noise parts (they add back to the input), and gives its
 *              moments roles: spark (sharpest), body (heaviest), grit (noise), and the resonances that become a shell.
 * 2. outcome() weighs Force against Guard: what passes, what the guard gives back (deflect) or swallows (absorb), and
 *              whether it breaks. Attack and defense are two readings of the same collision, not two presets.
 * 3. strike()  plays that collision with material from the recording, plus an element (elements.js). The sub is synthetic.
 * Pure: arrays in, arrays out. Works at 48 kHz.
 */
import * as D from '../vendor/sfxworkbench/dsp/index.js';

import { SR, clamp, TAU, smooth, lerp, ms, peakOf, norm, even, filt, speed, saturate, saturateShare, piece } from './kit.js';
import { ELEMENTS, buildUp, play } from './elements.js';
export { SR };

/* ---------- 1. casting ---------- */

/** Median of 2h+1 values around each position of an array, by a sorted sliding window. */
function medianFilter(src, n, h, out) {
  const w = [];
  const at = i => src[i < 0 ? 0 : i >= n ? n - 1 : i];
  const ins = v => { let a = 0, b = w.length; while (a < b) { const m = (a + b) >> 1; if (w[m] < v) a = m + 1; else b = m; } w.splice(a, 0, v); };
  const del = v => { let a = 0, b = w.length; while (a < b) { const m = (a + b) >> 1; if (w[m] < v) a = m + 1; else b = m; } w.splice(a, 1); };
  for (let j = -h; j <= h; j++) ins(at(j));
  for (let i = 0; i < n; i++) { out[i] = w[h]; del(at(i - h)); ins(at(i + h + 1)); }
}

/** Split x in two by comparing horizontal (steady) and vertical (sudden) smoothness of its spectrogram; a + b = x. */
function splitBy(x, N, want, lo, hi) {
  const fr = D.stft(x, N), F = fr.length, B = N / 2 + 1, H = N / 4;
  const mag = fr.map(f => { const m = new Float32Array(B); for (let k = 0; k < B; k++) m[k] = Math.hypot(f.re[k], f.im[k]); return m; });
  const hh = Math.max(2, Math.round(0.1 * SR / H)), hv = Math.max(3, Math.round(500 / (SR / N)));
  const Hm = mag.map(() => new Float32Array(B)), col = new Float32Array(F), co = new Float32Array(F), v = new Float32Array(B);
  for (let k = 0; k < B; k++) { for (let f = 0; f < F; f++) col[f] = mag[f][k]; medianFilter(col, F, hh, co); for (let f = 0; f < F; f++) Hm[f][k] = co[f]; }
  const A = fr.map((f, i) => {
    medianFilter(mag[i], B, hv, v);
    const re = new Float64Array(B), im = new Float64Array(B);
    for (let k = 0; k < B; k++) {
      const s = Hm[i][k] + v[k] > 0 ? Hm[i][k] / (Hm[i][k] + v[k]) : 0.5, r = want === 'steady' ? s : 1 - s;
      const g = r >= hi ? 1 : r <= lo ? 0 : Math.sin(Math.PI / 2 * (r - lo) / (hi - lo)) ** 2;
      re[k] = f.re[k] * g; im[k] = f.im[k] * g;
    }
    return { re, im };
  });
  const a = D.istft(A, N, x.length), b = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) b[i] = x[i] - a[i];
  return [a, b];
}
export function split(x) {
  const [tonal, rest] = splitBy(x, 4096, 'steady', 0.65, 0.8);
  const [sharp, noise] = splitBy(rest, 512, 'sudden', 0.6, 0.75);
  return { tonal, sharp, noise };
}

const rmsAt = (x, a, b) => { a = Math.max(0, a); b = Math.min(x.length, b); let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };

/** Resonances of a sound that does not ring: the peaks of its average spectrum, with short decays. */
function coarseModes(x) {
  const N = 8192, fr = D.stft(x, N), B = N / 2 + 1, m = new Float64Array(B);
  for (const f of fr) for (let k = 0; k < B; k++) m[k] += Math.hypot(f.re[k], f.im[k]);
  const e = D.smoothMag(m, 0.02), wide = D.smoothMag(m, 0.35), c = [];
  for (let k = Math.round(120 / SR * N); k < Math.round(12000 / SR * N); k++) if (e[k] > e[k - 1] && e[k] >= e[k + 1]) c.push({ f: k * SR / N, s: e[k] / wide[k], a: e[k] });
  c.sort((p, q) => q.s - p.s);
  const pick = []; for (const p of c) { if (pick.every(q => Math.abs(Math.log2(q.f / p.f)) > 0.12)) pick.push(p); if (pick.length >= 14) break; }
  const top = Math.max(1e-9, ...pick.map(p => p.a));
  return pick.map(p => ({ f: p.f, tau: 0.32 * Math.pow(400 / Math.max(200, p.f), 0.5), a: Math.sqrt(p.a / top) })).sort((p, q) => p.f - q.f);
}

/** Read a recording: { parts, sparks, bodies, grit, modes, key, env (noise colour) }. */
export function cast(ch, sr) {
  let x = D.monoMix(sr === SR ? ch : D.resample(ch, sr, SR));
  if (x.length > 12 * SR) x = x.slice(0, 12 * SR);
  if (x.length < 4096) x = D.padTo(x, 4096);
  x = norm(filt(D.dcBlock(x, SR), 'highpass', 65, 0.707, true));   // room rumble must not feed the bass
  const a = D.analyzeStructure([x], SR), parts = split(x);
  const low = filt(x, 'lowpass', 900), high = filt(x, 'highpass', 2000);
  const ev = a.transients.map(t => {
    let at = t.at, pk = 0;                                    // the actual attack: the steepest rise near the event
    for (let i = Math.max(1, t.at - ms(5)); i < Math.min(x.length, t.at + ms(35)); i++) { const v = Math.abs(x[i]); if (v > pk) { pk = v; at = i; } }
    let on = at; while (on > 0 && at - on < ms(6) && Math.abs(x[on]) > pk * 0.08) on--;
    const now = rmsAt(x, on, on + ms(12)), before = rmsAt(x, on - ms(45), on - ms(4));
    const contrast = clamp(20 * Math.log10((now + 1e-5) / (before + 1e-5)) / 40, 0, 1);
    const bright = rmsAt(high, on, on + ms(12)) / (now + 1e-6), sharp = rmsAt(parts.sharp, on, on + ms(12)) / (now + 1e-6);
    return { at: on, spark: now * (0.4 + bright) * (0.3 + sharp) * (0.3 + contrast), body: rmsAt(low, on, on + ms(120)) * (0.4 + contrast), level: now };
  });
  const far = (list, k) => { const o = []; for (const e of list) { if (o.every(q => Math.abs(q.at - e.at) > ms(30))) o.push(e); if (o.length >= k) break; } return o; };
  const sparks = far([...ev].sort((p, q) => q.spark - p.spark), 5), bodies = far([...ev].sort((p, q) => q.body - p.body), 4);
  // grit: windows of the noise and sharp parts where something is happening
  const dust = x.map((v, i) => parts.noise[i] + parts.sharp[i]), W = ms(60), cand = [];
  for (let i = 0; i + W < x.length; i += W >> 1) cand.push({ at: i, r: rmsAt(dust, i, i + W) });
  cand.sort((p, q) => q.r - p.r);
  const grit = cand.slice(0, Math.max(3, Math.round(cand.length * 0.35))).map(c => c.at);
  let modes = null, rings = false;
  const hit = x.slice(bodies[0].at, Math.min(x.length, bodies[0].at + ms(900)));
  try { modes = D.measureModes([hit], SR, { maxModes: 24 }).modes.filter(m => m.f > 90 && m.f < 14000 && m.tau > 0.012); } catch (e) { /* noise: use the coarse resonances */ }
  if (modes && modes.length >= 4) rings = true; else modes = coarseModes(x);
  // one object, not a chord of beeps: merge near neighbours, and widen a shell whose resonances crowd one band
  modes = [...modes].sort((p, q) => q.a - p.a).reduce((o, m) => (o.every(q => Math.abs(Math.log2(q.f / m.f)) > 0.09) ? [...o, m] : o), []);
  if (modes.length < 9) { const b = modes[0]; for (const [r, g] of [[0.53, 0.5], [1.57, 0.6], [2.31, 0.5], [2.92, 0.4], [3.87, 0.3], [5.1, 0.25]]) if (modes.length < 11 && b.f * r > 100 && b.f * r < 13000 && modes.every(q => Math.abs(Math.log2(q.f / (b.f * r))) > 0.09)) modes.push({ f: b.f * r, tau: b.tau / Math.sqrt(Math.max(1, r)), a: b.a * g }); }
  const env = D.smoothMag(meanSpectrum(dust, 2048), 0.12), mx = Math.max(...env) || 1;
  const en = y => y.reduce((q, v) => q + v * v, 0), tonal = clamp(1.6 * en(parts.tonal) / (en(x) || 1) - 0.1, 0, 1);
  return { x, parts, dust, air: untone(dust, tonal), xa: untone(x, tonal), sparks, bodies, grit, modes, rings, key: D.soundKey(a), env: env.map(v => v / mx), analysis: a };
}
/** The same recording without its pitch: peaks of the long-term spectrum levelled to their neighbourhood. For fire, wind, thunder.
 * A ringing source (tonal near 1) has no noise to offer, so its smoothed spectrum is refilled with fresh noise, frame by frame. */
function untone(x, tonal) {
  const N = 4096, m = meanSpectrum(x, N), wide = D.smoothMag(m, 1), fr = D.stft(x, N), pk = Math.max(...wide) || 1;
  const g = Array.from(m, (v, k) => clamp((wide[k] + pk * 0.004) / (v + pk * 1e-6), 0.02, 60));
  const R = D.rng(4242);
  return norm(D.istft(fr.map(f => {
    const re = f.re.map((v, k) => v * g[k]), im = f.im.map((v, k) => v * g[k]); if (tonal < 0.02) return { re, im };
    const s = D.smoothMag(Float64Array.from(f.re, (v, k) => Math.hypot(v, f.im[k])), 1.6), top = Math.max(...s);
    for (let k = 1; k < re.length; k++) { const a = R() * TAU, v = (s[k] + top * 0.03 / Math.sqrt(1 + k / 80)) * tonal; re[k] = re[k] * (1 - tonal) + v * Math.cos(a); im[k] = im[k] * (1 - tonal) + v * Math.sin(a); }
    return { re, im };
  }), N, x.length));
}
function meanSpectrum(x, N) { const fr = D.stft(x, N), m = new Float64Array(N / 2 + 1); for (const f of fr) for (let k = 0; k < m.length; k++) m[k] += Math.hypot(f.re[k], f.im[k]); return m; }

/* ---------- 2. the energy balance ---------- */

/**
 * force, guard, give in 0..1. Without a guard everything lands. A guard holds back up to its own strength; what is left
 * passes. A guard close to its limit strains: it knocks and cannot ring. A guard that is beaten breaks. What it holds is given back (give 0: deflect) or swallowed (give 1: absorb).
 */
export function outcome({ force, guard, give }) {
  if (guard < 0.02) return { name: 'Hit', pass: force, back: 0, held: 0, broke: 0, strain: 0 };
  const stopped = Math.min(force, guard), over = Math.max(0, force - guard), broke = over > 0.04 ? clamp(0.45 + guard * 0.7, 0, 1) : 0;
  const o = { pass: over + (broke ? 0.25 * stopped : 0), back: stopped * (1 - give), held: stopped * give, broke, strain: broke ? 1 : smooth(0.8, 0.96, stopped / guard) };
  o.name = broke ? 'Guard break' : over > 0 || guard - force < 0.12 ? 'Heavy block' : give > 0.5 ? 'Absorb' : 'Deflect';
  return o;
}

/* ---------- 3. the collision ---------- */

export const ELEMENT_NAMES = Object.fromEntries(Object.entries(ELEMENTS).map(([k, v]) => [k, v.name]));
export const ELEMENT_NOTES = Object.fromEntries(Object.entries(ELEMENTS).map(([k, v]) => [k, v.note]));
export const DEFAULTS = { force: 0.8, guard: 0, give: 0.2, size: 0.6, tail: 0.4, lead: 0.5, original: 0.25, power: 0.75, element: 'weapon', seed: 1 };

/** Render one collision. Returns { ch: [L, R] (not levelled), contact (sample), outcome, layers }. With `apart`, also
 * parts: { layer name: [L, R] }, which add up to ch. */
export function strike(C, params, apart = false) {
  const p = { ...DEFAULTS, ...params }, R = D.rng(p.seed * 7919 + 11), E = ELEMENTS[p.element], O = outcome(p), own_ = k => lerp(1, E[k] ?? 1, p.element === 'weapon' ? 0 : Math.min(1, p.power * 1.25));
  const leadN = p.lead > 0.02 ? ms(lerp(140, 620, p.lead * (0.4 + 0.6 * p.size)) * (E.build || 1)) : 0, T0 = leadN + ms(2);
  const total = T0 + Math.round(SR * (1.4 + 3.4 * p.tail + 1.4 * p.size));
  const L = new Float32Array(total), Rr = new Float32Array(total), layers = [], parts = {};
  const add = (name, x, at, gain, pan = 0, x2 = null, marks = null) => {
    if (gain < 1e-4 || !x.length) return;
    const own = apart && (parts[marks ? 'Element' : name] ??= [new Float32Array(total), new Float32Array(total)]);
    const th = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = Math.cos(th) * Math.SQRT2 * gain, gr = Math.sin(th) * Math.SQRT2 * gain, y = x2 || x;
    for (let i = 0; i < x.length; i++) { const j = at + i; if (j >= 0 && j < total) { const a = x[i] * gl, b = y[Math.min(i, y.length - 1)] * gr; L[j] += a; Rr[j] += b; if (own) { own[0][j] += a; own[1][j] += b; } } }
    if (marks) for (const [n, a, l, g] of marks) layers.push({ name: n, at: a, len: l, gain: g, element: true }); else layers.push({ name, at, len: x.length, gain });
  };
  // Another take uses other moments of the recording, not the same one re-pitched.
  const pickFrom = (list, spread) => list[Math.min(list.length - 1, Math.floor(R() * R() * Math.min(list.length, spread)))];
  const first = p.seed === 1, spark = first ? C.sparks[0] : pickFrom(C.sparks, 5), body = first ? C.bodies[0] : pickFrom(C.bodies, 4);
  const big = Math.pow(2, lerp(0.9, -1.35, p.size)) * (first ? 1 : 1 + (R() - 0.5) * 0.08); // speed of the main copy

  /* lead-in: the recording's own noise, reversed and rising, ending in a short silence before contact */
  const kit = { C, p, R, O, T0, total, add, big };
  if (leadN && !buildUp(kit, leadN)) {
    const g0 = C.grit[Math.floor(R() * C.grit.length)], src = piece(C.dust, Math.max(0, Math.min(g0, C.dust.length - ms(300))), ms(300));
    let w = D.timeStretch([speed(src, lerp(1, 0.6, p.size))], SR, Math.max(1, leadN / Math.max(1, src.length / lerp(1, 0.6, p.size))), 'pv')[0];
    w = D.padTo(norm(w), leadN).slice(0, leadN);
    const gap = ms(lerp(12, 34, p.lead)), o = new Float32Array(leadN); let z = 0;
    for (let i = 0; i < leadN - gap; i++) { const u = i / (leadN - gap), c = 1 - Math.exp(-TAU * (300 * Math.pow(26, u)) / SR); z += (w[i] - z) * c; o[i] = z * Math.pow(u, 2.6) * Math.min(1, (leadN - gap - i) / ms(4)); }
    add('Lead-in', even(o, 0.13), 0, 1.4 * p.lead, 0);
  }

  /* the crack: the sharpest moment, driven hard. A guard dulls it only if it swallows. */
  const cr = piece(C.x, spark.at, ms(lerp(45, 90, p.size)), ms(26)); norm(cr);
  C.sparks.filter(s => s !== spark).slice(0, Math.round(4 * p.force)).forEach((s, k) => { const y = norm(piece(C.x, s.at, ms(30), ms(9))), d = ms(0.4 + 1.5 * (k + R())); for (let i = 0; i < y.length && i + d < cr.length; i++) cr[i + d] += 0.45 * y[i]; });
  let crack = norm(saturate(norm(speed(cr, lerp(1.25, 0.8, p.size))), 1.5 + 7 * p.force));
  crack = filt(crack, 'highpass', 220, 0.707, true);
  if (O.held > 0) { let z = 0; const h = O.held / Math.max(0.05, p.force); for (let i = 0; i < crack.length; i++) { const c = 1 - Math.exp(-TAU * lerp(16000, 900, h * smooth(0, ms(14), i)) / SR); z += (crack[i] - z) * c; crack[i] = lerp(crack[i], z, h); } }
  add('Crack', even(crack, 0.34), T0, (0.4 + 0.6 * p.force) * own_('crack'), 0);

  /* the recording itself, untouched, from the same moment */
  if (p.original > 0.01) add('Original', even(piece(C.x, spark.at, ms(700)), 0.3), T0, p.original * (0.5 + 0.5 * p.force) * (1 - 0.6 * O.held) * (0.4 + 0.6 * own_('body')), 0);

  /* what passes: several speeds of the heaviest moment, each owning a band, highs rebuilt by saturation; and the sub */
  const land = O.broke ? T0 + ms(lerp(70, 120, p.size)) : T0;     // a guard holds for a moment before it gives way
  if (O.pass > 0.02) {
    const src = piece(C.x, body.at, ms(420), ms(150)), n = ms(lerp(260, 900, p.size)), mix = new Float32Array(n);
    const bands = [[1, 1800, 0, 0.55], [0.5, 420, 2200, 0.85], [0.25, 160, 520, 1], [0.125, 90, 200, 0.8]], late = ms(lerp(6, 34, p.size));
    for (const [r, lo, hi, g] of bands) {
      let y = speed(src, r * big * 1.6);
      if (lo) y = filt(y, 'highpass', lo); if (hi) y = filt(y, 'lowpass', hi);
      norm(y); const d = ms(lerp(70, 260, p.size)) * (hi && hi < 600 ? 1.4 : 1);
      const at = r < 0.5 ? late : 0;
      for (let i = 0; i < Math.min(n - at, y.length); i++) mix[i + at] += y[i] * g * Math.exp(-i / d);
    }
    norm(mix); const hot = filt(saturate(mix, 3 + 9 * p.force), 'highpass', 1500);
    for (let i = 0; i < n; i++) mix[i] = Math.tanh(1.4 * mix[i]) + 0.35 * hot[i];
    const fo = Math.round(n * 0.4); for (let i = 0; i < fo; i++) mix[n - 1 - i] *= i / fo;
    add('Body', even(mix, 0.36), land + ms(3), own_('body') * Math.pow(O.pass, 0.7), 0);
    // sub: one pitch drop tuned to the recording's key, folded into the bass
    let f = C.key; while (f > 62) f /= 2; while (f < 31) f *= 2;
    const sn = ms(lerp(220, 800, p.size)), sub = new Float32Array(sn); let ph = 0;
    for (let i = 0; i < sn; i++) { const t = i / SR; ph += TAU * f * (1 + 2.4 * Math.exp(-t / 0.035)) / SR; sub[i] = Math.sin(ph) * Math.min(1, i / ms(3)) * Math.exp(-t / lerp(0.09, 0.3, p.size)) * (1 - i / sn); }
    add('Sub', norm(sub), land + ms(8) + late, 0.36 * own_('sub') * Math.pow(O.pass, 0.8) * lerp(0.4, 1, p.size), 0);
  }

  /* the guard: a shell made of the recording's own resonances. Deflecting it rings and bends up; absorbing it sinks. */
  const shellGain = O.back + 0.35 * O.held + (O.broke ? 0.3 * p.guard : 0);
  if (shellGain > 0.02 || E.ring) {
    const own = p.guard < 0.02, life = O.broke ? (land - T0) / SR : 9, n = ms(lerp(500, 1700, 0.4 + 0.4 * p.size + 0.2 * p.tail)), a = new Float32Array(n), b = new Float32Array(n);
    const lift = lerp(1.5, 0.75, p.size) * (E.shell || 1), bend = O.back > O.held ? 0.045 : -0.16;
    C.modes.forEach((m, k) => {
      let f = clamp(m.f * lift, 140, 15000);
      if (p.element === 'arcane') { const st = 12 * Math.log2(f / C.key), scale = [0, 7, 12, 14, 19, 24]; const oct = Math.floor(st / 24) * 24, q = scale.reduce((s, v) => (Math.abs(st - oct - v) < Math.abs(st - oct - s) ? v : s), 0); f = clamp(C.key * Math.pow(2, (oct + q) / 12), 140, 15000); }
      const tau = clamp(m.tau * (O.back > 0 ? 1.6 : 1), 0.05, 0.42) * Math.pow(900 / Math.max(300, f), 0.3) * (1 - 0.65 * O.held / Math.max(0.05, p.force)) * lerp(0.7, 1.3, p.size) * (O.broke ? 1 : 1 - 0.8 * O.strain), det = 1 + (R() - 0.5) * 0.006;
      let p1 = R() * TAU, p2 = p1 + R();
      for (let i = 0; i < n; i++) {
        const t = i / SR, g = Math.pow(m.a, 0.7) * Math.exp(-t / tau) * Math.min(1, i / 30) * (t > life ? Math.exp(-(t - life) / 0.006) : 1), w = TAU * f * (1 + bend * (1 - Math.exp(-t / 0.12))) / SR;
        p1 += w; p2 += w * det; a[i] += g * Math.sin(p1); b[i] += g * Math.sin(p2);
      }
    });
    even(a, 0.22, b);
    add('Shell', a, T0, own ? E.ring * p.force * (0.3 + p.power) : 0.95 * Math.pow(shellGain, 0.8), 0, b);
  }

  /* strained: close to its limit the guard gives a short, dense knock instead of a ring */
  if (O.strain > 0.05 && !O.broke) {
    const src = piece(C.x, body.at, ms(260), ms(90)), n = ms(lerp(110, 230, p.size)), k = new Float32Array(n);
    for (const [r, lo, hi, g] of [[0.7, 350, 1500, 0.8], [0.35, 95, 420, 1]]) { const y = norm(filt(filt(speed(src, r * big * 1.6), 'highpass', lo, 0.707, true), 'lowpass', hi)); for (let i = 0; i < Math.min(n, y.length); i++) k[i] += y[i] * g * Math.exp(-i / ms(lerp(28, 60, p.size))); }
    for (let i = 0; i < n; i++) k[i] = Math.tanh(1.8 * k[i]) * Math.min(1, (n - i) / ms(20));
    add('Knock', even(k, 0.3), T0 + ms(2), O.strain * Math.pow(p.force, 0.7), 0);
  }

  /* deflected: the blow leaves sideways, rising and thinning */
  if (O.back > 0.12 && !O.broke) {
    const side = R() < 0.5 ? -1 : 1, g0 = C.grit[Math.floor(R() * C.grit.length)];
    let y = speed(piece(C.x, Math.max(0, Math.min(g0, C.x.length - ms(420))), ms(420)), u => lerp(0.9, 2.7, u * u) * lerp(1.2, 0.8, p.size));
    y = filt(y, 'highpass', 700); const n = y.length;
    const l = y.map((v, i) => v * Math.exp(-3.2 * i / n) * Math.cos((0.5 + 0.45 * side * i / n) * Math.PI / 2)), r = y.map((v, i) => v * Math.exp(-3.2 * i / n) * Math.sin((0.5 + 0.45 * side * i / n) * Math.PI / 2));
    even(l, 0.17, r); add('Ricochet', l, T0 + ms(16), O.back, 0, r);
  }

  /* absorbed: the blow is drawn inward, reversed and closing, then shut */
  if (O.held > 0.2 && !O.broke) {
    const n = ms(lerp(260, 560, p.size)), src = piece(C.x, body.at, ms(500), ms(200));
    let y = D.padTo(speed(src, 0.55 * big + 0.15), n).slice(0, n).reverse(); let z = 0, z2 = 0;
    for (let i = 0; i < n; i++) { const u = i / n, c = 1 - Math.exp(-TAU * lerp(2600, 160, u) / SR); z += (y[i] - z) * c; z2 += (z - z2) * c; y[i] = z2 * Math.sin(Math.PI * Math.pow(u, 1.7)) ; }
    add('Draw-in', even(y, 0.24), T0 + ms(35), O.held, 0);
  }

  /* broken: the shell falls apart into pieces of itself and of the recording */
  const shards = O.broke ? Math.round(18 + 34 * p.guard) : E.shards || 0;
  for (let k = 0; k < shards; k++) {
    const t = land + Math.round(SR * Math.pow(R(), 2.1) * lerp(0.35, 1.1, p.size)), m = C.modes[Math.floor(R() * C.modes.length)], s = C.sparks[Math.floor(R() * C.sparks.length)];
    const y = speed(piece(C.x, s.at, ms(24 + 40 * R()), ms(9)), lerp(1.1, 3, R()) * lerp(1.2, 0.75, p.size)); norm(y);
    const f = clamp(m.f * (E.shell || 1) * lerp(1, 2.8, R()), 500, 14000), tau = 0.012 + 0.07 * R(), n = ms(tau * 5000), z = new Float32Array(Math.max(n, y.length));
    for (let i = 0; i < z.length; i++) z[i] = (i < n ? 0.6 * Math.sin(TAU * f * i / SR) * Math.exp(-i / SR / tau) : 0) + (i < y.length ? 0.7 * y[i] : 0);
    add('Shards', z, t, 0.36 * (O.broke || 0.8) * Math.pow(0.35, (t - land) / SR) * (0.35 + 0.65 * R()), R() * 1.7 - 0.85);
  }

  /* the element: what the collision sets off. It follows the energy: into the target, back out, or smothered. */
  if (p.power > 0.01) play({ ...kit, land, L, Rr });

  /* tail: noise with the recording's own colour, highs dying first, different in each ear */
  const tailGain = 0.3 * p.tail * (O.pass + 0.55 * O.back + 0.2 * O.held);
  if (tailGain > 0.004) {
    const N = 2048, H = N / 4, sec = 0.35 + 2.6 * p.tail, n = Math.min(total - land, Math.round(sec * SR * 1.1)), F = Math.ceil((n + N) / H), B = N / 2 + 1, warp = lerp(0.8, 1.9, p.size);
    const make = () => { const fr = []; for (let f = 0; f < F; f++) { const re = new Float64Array(B), im = new Float64Array(B), t = f * H / SR; for (let k = 1; k < B; k++) { const hz = k * SR / N, e = C.env[Math.min(B - 1, Math.round(k * warp))], t60 = sec / (1 + hz / (3200 * (E.tailBright || 1))), g = (0.15 + e) / Math.pow(1 + hz / 500, 0.55) * Math.exp(-6.9 * t / t60), a = R() * TAU; re[k] = g * Math.cos(a); im[k] = g * Math.sin(a); } fr.push({ re, im }); } const y = filt(D.istft(fr, N, n), 'highpass', 70); for (let i = 0; i < n; i++) y[i] *= Math.min(1, i / ms(18)) * Math.min(1, (n - i) / ms(60)); return y; };
    const a = make(), b = make(), w = even(a, 0.16, b);
    add('Tail', w, land + ms(14), tailGain * 3.2 * own_('tail'), 0, b);
  }
  const clean = pair => pair.map(c => filt(c, 'highpass', 24));
  for (const k in parts) parts[k] = clean(parts[k]);
  return { ch: clean([L, Rr]), ...(apart && { parts }), contact: T0, outcome: O, layers, params: p };
}

/* ---------- finishing and checks ---------- */

const truePeak = ch => { let m = 0; for (const c of ch) { const p = peakOf(c), lim = p * 0.7; m = Math.max(m, p); for (let i = 12; i < c.length - 12; i++) if (Math.abs(c[i]) > lim) for (const d of [0.25, 0.5, 0.75]) m = Math.max(m, Math.abs(D.sincAt(c, i + d, 1))); } return m; };
/** The four layers a sound is handed over in: few enough for SFX Workbench's layer stack. */
export const LAYERS = { Hit: ['Crack', 'Original', 'Knock'], Body: ['Body', 'Sub'], Shell: ['Shell', 'Ricochet', 'Draw-in', 'Shards'], 'Element and tail': ['Element', 'Lead-in', 'Charge tone', 'Collapse', 'Tail', 'Space'] };
function layered(parts, n) {
  const out = {};
  for (const [name, list] of Object.entries(LAYERS)) for (const k of list) if (parts[k]) { const o = out[name] ??= [new Float32Array(n), new Float32Array(n)]; parts[k].forEach((c, j) => { for (let i = 0; i < n; i++) o[j][i] += c[i] || 0; }); }
  return out;
}
/** One gain and one saturation for a whole family, so a light block stays lighter than a full hit. */
export function finish(list, drive = 1.6) {
  // sounds rendered in parts keep them as `stems`: each layer takes its share of the saturation, so they add up to the sound
  const pk = Math.max(...list.map(s => Math.max(...s.ch.map(peakOf)))) || 1;
  const out = list.map(({ parts, ...s }) => {
    const x = s.ch.map(c => c.map(v => v / pk)), o = { ...s, ch: x.map(c => saturate(c, drive)) };
    if (parts) { const l = layered(parts, x[0].length); o.stems = Object.entries(l).map(([name, ch]) => ({ name, ch: ch.map((c, j) => saturateShare(c.map(v => v / pk), x[j], drive)) })); }
    return o;
  });
  const tp = Math.max(...out.map(s => truePeak(s.ch))), g = D.dbToLin(-1) / tp;
  for (const s of out) {
    s.ch = s.ch.map(c => c.map(v => v * g));
    const thr = 10 ** (-60 / 20); let e = s.ch[0].length; while (e > s.contact + ms(120) && Math.abs(s.ch[0][e - 1]) < thr && Math.abs(s.ch[1][e - 1]) < thr) e--;
    const cut = c => { const o = c.slice(0, e), f = Math.min(ms(8), e); for (let i = 0; i < f; i++) o[e - 1 - i] *= i / f; return o; };
    s.ch = s.ch.map(cut); if (s.stems) for (const t of s.stems) t.ch = t.ch.map(c => cut(c.map(v => v * g)));
    s.checks = checks(s);
  }
  return out;
}
export function checks(s) {
  const [l, r] = s.ch, n = l.length, k = s.ch.map(c => D.kWeight(c, SR)), W = Math.min(n, ms(400)); let sum = 0, best = 0;
  for (let i = 0; i < n; i++) { sum += k[0][i] ** 2 + k[1][i] ** 2; if (i >= W) sum -= k[0][i - W] ** 2 + k[1][i - W] ** 2; if (sum > best) best = sum; }
  const pk = Math.max(peakOf(l), peakOf(r)); let first = s.contact; while (first < n && Math.abs(l[first]) < pk * 0.1 && Math.abs(r[first]) < pk * 0.1) first++;
  let st = 0, mo = 0; for (let i = 0; i < n; i++) { st += (l[i] ** 2 + r[i] ** 2) / 2; mo += ((l[i] + r[i]) / 2) ** 2; }
  const m = l.map((v, i) => (v + r[i]) / 2), lo = filt(m, 'lowpass', 120, 0.707, true); let le = 0, te = 0; for (let i = 0; i < n; i++) { le += lo[i] ** 2; te += m[i] ** 2; }
  return { seconds: n / SR, momentary: -0.691 + 10 * Math.log10(best / W + 1e-12), truePeakDb: 20 * Math.log10(truePeak(s.ch)), latencyMs: (first - s.contact) / SR * 1000, monoLossDb: 10 * Math.log10((mo + 1e-12) / (st + 1e-12)), subShare: le / (te || 1), contactMs: s.contact / SR * 1000 };
}

/** The matched set from one recording: the same blow against five guards. */
export const FAMILY = [
  { label: 'Attack', guard: 0, give: 0.2 }, { label: 'Deflect', guard: 1, give: 0.05 }, { label: 'Heavy block', guard: null, give: 0.2 },
  { label: 'Absorb', guard: 1, give: 0.95 }, { label: 'Guard break', guard: 0.5, give: 0.2, minForce: 0.75 },
];
/** The settings of each member: [{ label, ...params }]. */
export const familyParams = params => FAMILY.map(f => { const force = Math.max(params.force ?? DEFAULTS.force, f.minForce || 0); return { ...params, force, guard: f.guard === null ? clamp(force + 0.05, 0, 1) : f.guard, give: f.give, label: f.label }; });
export const family = (C, params) => familyParams(params).map(({ label, ...p }) => ({ ...strike(C, p), label }));
