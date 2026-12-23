// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../src/vendor/sfxworkbench/dsp/index.js';
import * as I from '../src/engine/impactify.js';
import { CHARACTERS, strikeAs } from '../src/playhead/character.js';
import { importMessage, workbenchUrl, MAX_FILES } from '../src/send.js';

const read = id => { const b = readFileSync(new URL(`../sounds/${id}.wav`, import.meta.url)), w = D.decodeWav(Uint8Array.from(b).buffer); return I.cast(w.ch, w.sr); };
const can = read('can'), gravel = read('gravel');
const adds = r => { let e = 0; r.ch.forEach((c, j) => { for (let i = 0; i < c.length; i++) { let s = 0; for (const t of r.stems) s += t.ch[j][i]; e = Math.max(e, Math.abs(s - c[i])); } }); return e; };
const like = (r, a, b) => { const [l, q] = r.ch, s = r.contact + a * 48, n = Math.min(l.length, r.contact + b * 48); let x = 0, y = 0, z = 0; for (let i = s; i < n; i++) { x += l[i] ** 2; y += q[i] ** 2; z += l[i] * q[i]; } return z / Math.sqrt(x * y + 1e-20); };

test('layers add up to the sound, saturation included, and rendering in layers does not change it', () => {
  for (const p of [{}, { element: 'water', guard: 0.5, force: 0.9 }, { element: 'implosion', guard: 1, give: 0.9 }]) {
    const [a] = I.finish([I.strike(can, p)]), [b] = I.finish([I.strike(can, p, true)]); assert.deepEqual(a.ch[0], b.ch[0]); assert.ok(!a.stems && b.stems.length >= 3 && b.stems.length <= 4); assert.ok(adds(b) < 1e-5, `off by ${adds(b)}`);
  }
});
test('every character renders clean, on time, under the peak limit, and in layers that add up', async () => {
  for (const k of Object.keys(CHARACTERS)) for (const p of [{ element: 'fire' }, { guard: 0.5, force: 0.85 }, { guard: 1, give: 0.95 }]) {
    const [r] = I.finish([await strikeAs(k, can, p)]); for (const c of r.ch) for (const v of c) if (!Number.isFinite(v)) assert.fail(`${k}: not a number`);
    assert.ok(r.checks.truePeakDb <= -0.99 && r.checks.latencyMs < 5 && r.checks.monoLossDb > -4, `${k}: ${JSON.stringify(r.checks)}`); assert.ok(r.checks.seconds < 9); assert.ok(adds(r) < 1e-5, `${k}: off by ${adds(r)}`);
  }
});
test('Wide spreads what follows the hit and leaves the first 25 ms as they were', async () => {
  const [a] = I.finish([await strikeAs('plain', can, { guard: 0.5, force: 0.85 })]), [b] = I.finish([await strikeAs('wide', can, { guard: 0.5, force: 0.85 })]);
  assert.ok(like(b, 200, 900) < like(a, 200, 900) - 0.2, `${like(a, 200, 900)} to ${like(b, 200, 900)}`); assert.ok(Math.abs(like(b, 0, 25) - like(a, 0, 25)) < 0.02);
});
test('Epic lasts longer, Performed strikes again where the recording does', async () => {
  const [a] = I.finish([await strikeAs('plain', gravel, {})]), [e] = I.finish([await strikeAs('epic', gravel, {})]); assert.ok(e.checks.seconds > a.checks.seconds + 0.3);
  const r = await strikeAs('performed', gravel, {}); assert.ok(r.layers.filter(l => l.name === 'Crack').length > 5);
});
test('the message is one SFX Workbench takes', () => {
  const f = { name: 'can_fire_hit_1.wav', bytes: new ArrayBuffer(8), role: 'mix' }, m = importMessage([f, { ...f, role: 'stem' }], 'Can, Fire set', 1);
  assert.equal(m.type, 'sfxworkbench:import'); assert.equal(m.v, 1); assert.match(m.id, /^[A-Za-z0-9._-]{1,160}$/); assert.deepEqual(m.files.map(x => x.role), ['mix', 'stem']);
  assert.match(importMessage([{ ...f, name: 'ž'.repeat(300) }], '', 1).id, /^[A-Za-z0-9._-]{1,160}$/); assert.throws(() => importMessage(Array(MAX_FILES + 1).fill(f), ''));
});
test('sending stays on the same site', () => {
  assert.equal(workbenchUrl('https://eigensoundlab.github.io/impactify/'), 'https://eigensoundlab.github.io/SFXWorkbench/'); assert.equal(workbenchUrl('file:///home/me/impactify.html'), null); assert.equal(workbenchUrl('http://localhost:8080/'), null);
  assert.equal(workbenchUrl('http://localhost:8080/impactify/?workbench=/SFXWorkbench/'), 'http://localhost:8080/SFXWorkbench/'); assert.equal(workbenchUrl('https://eigensoundlab.github.io/impactify/?workbench=https://example.com/'), null);
});
