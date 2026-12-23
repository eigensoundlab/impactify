// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../src/vendor/sfxworkbench/dsp/index.js';
import * as I from '../src/engine/impactify.js';
import { ELEMENTS } from '../src/engine/elements.js';
import { SOUNDS } from '../src/sounds.js';

const read = id => { const b = readFileSync(new URL(`../sounds/${id}.wav`, import.meta.url)), w = D.decodeWav(Uint8Array.from(b).buffer); return { ...w, cast: I.cast(w.ch, w.sr) }; };
const can = read('can'), foil = read('foil');
const energy = x => x.reduce((s, v) => s + v * v, 0);

test('the three parts of a recording add back to it', () => {
  for (const { cast: C } of [can, foil]) { let e = 0; for (let i = 0; i < C.x.length; i++) e = Math.max(e, Math.abs(C.x[i] - C.parts.tonal[i] - C.parts.sharp[i] - C.parts.noise[i])); assert.ok(e < 1e-5, `error ${e}`); }
  assert.ok(energy(foil.cast.parts.tonal) > 5 * energy(foil.cast.parts.noise), 'a ringing foil is mostly tonal');
});

test('force against guard decides the outcome, and energy is not invented', () => {
  const o = (force, guard, give = 0.1) => I.outcome({ force, guard, give });
  assert.equal(o(0.8, 0).name, 'Hit'); assert.equal(o(0.9, 0.4).name, 'Guard break'); assert.equal(o(0.8, 0.85).name, 'Heavy block'); assert.equal(o(0.5, 1).name, 'Deflect'); assert.equal(o(0.5, 1, 0.9).name, 'Absorb');
  for (let f = 0.1; f <= 1; f += 0.1) for (let g = 0; g <= 1; g += 0.1) { const q = o(f, g, 0.5); assert.ok(q.back + q.held <= f + 1e-9); assert.ok(q.pass <= f + 1e-9); }
});

test('every style and outcome renders clean, on time and under the peak limit', () => {
  for (const el of Object.keys(ELEMENTS)) for (const [r] of I.FAMILY.map(f => I.finish([I.strike(can.cast, { element: el, force: 0.85, guard: f.guard === null ? 0.9 : f.guard, give: f.give, tail: 0.3 })]))) {
    for (const c of r.ch) for (const v of c) if (!Number.isFinite(v)) assert.fail(`${el}: not a number`);
    assert.ok(r.checks.truePeakDb <= -0.99, `${el}: ${r.checks.truePeakDb} dBTP`); assert.ok(r.checks.latencyMs < 5, `${el}: starts ${r.checks.latencyMs} ms late`); assert.ok(r.checks.monoLossDb > -4, `${el}: loses ${r.checks.monoLossDb} dB in mono`); assert.ok(r.checks.seconds < 8);
  }
});

test('the same settings give the same sound, another take does not', () => {
  const a = I.strike(can.cast, { element: 'frost', seed: 3 }), b = I.strike(can.cast, { element: 'frost', seed: 3 }), c = I.strike(can.cast, { element: 'frost', seed: 4 });
  assert.deepEqual(a.ch[0], b.ch[0]); assert.notDeepEqual(a.ch[0], c.ch[0]);
});

test('a matched set keeps its levels: a block is lighter than the guard breaking', () => {
  const s = I.finish(I.family(can.cast, {})), m = Object.fromEntries(s.map(r => [r.label, r.checks.momentary]));
  assert.deepEqual(s.map(r => r.label), ['Attack', 'Deflect', 'Heavy block', 'Absorb', 'Guard break']); assert.ok(m['Heavy block'] < m['Guard break']); assert.ok(m.Absorb < m.Attack);
});

test('frost is not a bell: its late sound is noise and cracks, crystal keeps ringing', () => {
  // flatness of the spectrum 0.4 to 0.8 s after contact, 2 to 9 kHz: near 1 is noise, near 0 is tones
  const flat = el => { const r = I.strike(can.cast, { element: el, force: 0.85, tail: 0.5, power: 1, original: 0 }), x = r.ch[0].slice(r.contact + 19200, r.contact + 38400), fr = D.stft(x, 4096), m = new Float64Array(2049); for (const f of fr) for (let k = 0; k < 2049; k++) m[k] += f.re[k] ** 2 + f.im[k] ** 2; let l = 0, s = 0, n = 0; for (let k = 170; k < 770; k++) { l += Math.log(m[k] + 1e-12); s += m[k] + 1e-12; n++; } return Math.exp(l / n) / (s / n); };
  assert.ok(flat('frost') > 2 * flat('crystal'), `frost ${flat('frost').toFixed(3)}, crystal ${flat('crystal').toFixed(3)}`);
});

test('every listed sound is there and can be cast', () => { for (const s of SOUNDS) { const r = read(s.id); assert.ok(r.cast.sparks.length > 0 && r.cast.modes.length > 3, s.id); } });
