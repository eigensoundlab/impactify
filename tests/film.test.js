// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../src/vendor/sfxworkbench/dsp/index.js';
import { cast } from '../src/engine/impactify.js';
import { ELEMENTS } from '../src/engine/elements.js';
import { makeFilm, OUTCOMES } from '../src/video/make.js';
import { FILM_IDEAS, FORMATS, timeline, filmAudio, drawFilm } from '../src/video/film.js';
import { drawScene, TINT } from '../src/video/scene.js';

globalThis.Path2D ??= class { };
/** A stand-in drawing context that fails on any coordinate that is not a number. */
function paper() {
  let calls = 0; const grad = { addColorStop() { } };
  const g = new Proxy({ measureText: s => ({ width: s.length * 20 }), createRadialGradient: (...a) => { a.forEach(v => assert.ok(Number.isFinite(v))); return grad; } }, { get: (o, k) => (k in o ? o[k] : (...a) => { calls++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}(${a})`); if (k === 'arc' && a[2] < 0) assert.fail('negative radius'); }), set: (o, k, v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)} = ${v}`); o[k] = v; return true; } });
  return { g, count: () => calls };
}

test('every style has a colour and draws at every moment of every outcome', () => {
  for (const el of Object.keys(ELEMENTS)) { assert.ok(TINT[el], el); for (const outcome of OUTCOMES) for (const t of [-9, -1, -0.5, -0.2, -0.01, 0, 0.05, 0.1, 0.3, 0.8, 1.6, 2.4]) { const p = paper(); drawScene(p.g, 0, 0, 990, 220, { el, outcome, t, ink: '#fff' }); assert.ok(p.count() > 20); } }
});

const w = D.decodeWav(Uint8Array.from(readFileSync(new URL('../sounds/can.wav', import.meta.url))).buffer), C = cast(w.ch, w.sr);
test('film ideas use real styles and outcomes, in three or four rows', () => { for (const f of Object.values(FILM_IDEAS)) { assert.ok(f.rows.length >= 3 && f.rows.length <= 4); assert.ok(f.title.length <= 34); for (const [e, o] of f.rows) assert.ok(ELEMENTS[e] && OUTCOMES.includes(o), `${e} ${o}`); } });

test('a film plays the recording, each scene in turn, then all again; sound and picture agree', () => {
  const film = makeFilm({ title: 'T', sourceName: 'Can', source: { ch: w.ch, sr: w.sr }, cast: C, rows: FILM_IDEAS.elements.rows }), T = timeline(film), a = filmAudio(film, T);
  assert.ok(T.end > 8 && T.end < 25, `${T.end} s`); assert.equal(a[0].length, Math.ceil(T.end * 48000)); assert.ok(D.peak(a) <= D.dbToLin(-1.9)); let last = T.srcEnd;
  for (const r of T.rows) { assert.ok(r.at >= last && r.contact > r.at && r.end > r.contact); last = r.end; const s = Math.round(r.contact * 48000), e = (x, y) => { let q = 0; for (let i = x; i < y; i++) q += a[0][i] ** 2; return q / (y - x); }; assert.ok(e(s, s + 2400) > 6 * e(s - 1900, s - 200), 'the hit is where the picture shows contact'); }
  for (const { w: W, h: H } of Object.values(FORMATS)) for (const t of [0, 1, T.rows[1].contact, T.recap[2], T.end]) drawFilm(paper().g, W, H, t, film, T);
});
