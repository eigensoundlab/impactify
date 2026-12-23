// SPDX-License-Identifier: Apache-2.0
/**
 * Character: the same collision, finished with Playhead (src/vendor/playhead). Playhead finds the events in a sound and
 * where each attack ends, so width and reverb can go to what comes after the hit and leave the hit alone; it can also
 * search small moves of the layers against each other, and read the rhythm of a recording.
 * No page and no Web Audio here: a cast and settings in, a sound for finish() out. The scores behind "Punchy" and "Epic"
 * are Playhead's heuristics, not proof that a version sounds better.
 */
import Playhead from '../vendor/playhead/playhead-core.mjs';
import { strike, SR } from '../engine/impactify.js';
import { clamp, ms } from '../engine/kit.js';

export const CHARACTERS = {
  plain: { name: 'As made', note: 'The collision as the engine makes it.' },
  punch: { name: 'Punchy', note: 'Playhead moves the layers by up to 60 ms and a few dB so they strike together. Clearest on heavy blocks and guard breaks.', goal: 'punch' },
  wide: { name: 'Wide', note: 'What follows the hit spreads out to the sides. The attack and the lows stay centred, and mono playback stays close. Elements that are wide already get less.', width: 80 },
  epic: { name: 'Epic', note: 'Layers arranged for size, a long reverb on what follows the hit, and width. The attack stays dry. The outcomes sound more alike, so check them side by side.', goal: 'big', wet: -9, width: 70 },
  performed: { name: 'Performed', note: 'The recording plays the effect: its next events strike again, and its busyness steers the element. Best with crumpled paper, gravel or bubbles; the outcomes sound more alike.', follow: true },
};
export const PLAYHEAD_VERSION = Playhead.version;

const sum = (parts, n) => { const o = [new Float32Array(n), new Float32Array(n)]; for (const p of Object.values(parts)) p.forEach((c, j) => { for (let i = 0; i < n; i++) o[j][i] += c[i] || 0; }); return o; };
const read = ch => Playhead.analyze({ sampleRate: SR, channels: ch }, { profile: 'sfx', assetClass: 'sfx', curveRate: 100 });

/** Small moves of the layers, searched by Playhead. The crack, the element and the lead-in stay where they are. */
async function arrange(r, goal) {
  const names = Object.keys(r.parts).filter(k => !['Lead-in', 'Charge tone', 'Collapse'].includes(k)); if (names.length < 3) return;
  const list = []; for (const k of names) list.push({ doc: await read(r.parts[k].map(c => c.slice(r.contact, r.contact + ms(1100)))), offset: 0, gain: 0, lock: k === 'Crack' || k === 'Element' });
  const best = Playhead.arrange(list, { goal, range: 0.06, gainRange: [-4, 2], minOffset: 0, count: 1, seed: 1 }).candidates[0]; if (!best) return;
  names.forEach((k, i) => {
    const { offset, gain } = best.parts[i], d = Math.round(offset * SR), g = Math.pow(10, gain / 20); if (!d && g === 1) return;
    r.parts[k] = r.parts[k].map(c => { const o = new Float32Array(c.length); for (let j = Math.max(0, d); j < o.length; j++) o[j] = c[j - d] * g; return o; });
    for (const l of r.layers) if (l.name === k) l.at += d;
  });
}

/** How alike the two channels are from 60 ms to 1 s after the contact: 1 is mono, 0 is as wide as it should get. */
function likeness(r) { const [a, b] = sum(r.parts, r.ch[0].length); let l = 0, q = 0, x = 0; for (let i = r.contact + ms(60); i < Math.min(a.length, r.contact + SR); i++) { l += a[i] ** 2; q += b[i] ** 2; x += a[i] * b[i]; } return x / Math.sqrt(l * q + 1e-20); }

/** One of Playhead's tools on everything from the contact on; what it adds becomes the layer Space. */
async function space(r, tool, params) {
  const dry = sum(r.parts, r.ch[0].length).map(c => c.slice(r.contact)), out = (await Playhead.process({ sampleRate: SR, channels: dry }, tool, params)).outputs[0].channels;
  // the tool may lower the whole sound to keep its peak: read that gain at the loudest dry sample, where nothing is added
  let at = 0, pk = 0; for (let i = 0; i < dry[0].length; i++) { const v = Math.abs(dry[0][i] + dry[1][i]); if (v > pk) { pk = v; at = i; } }
  const k = pk ? (out[0][at] + out[1][at]) / (dry[0][at] + dry[1][at]) : 1, n = Math.min(r.contact + out[0].length, r.ch[0].length + Math.round(2.4 * SR)), old = r.parts.Space, sp = [new Float32Array(n), new Float32Array(n)];
  sp.forEach((o, j) => { for (let i = 0; i < n; i++) { const q = i - r.contact; o[i] = (old ? old[j][i] || 0 : 0) + (q >= 0 ? out[j][q] / k - (dry[j][q] || 0) : 0); } });
  if (!old) r.layers.push({ name: 'Space', at: r.contact, len: n - r.contact, gain: 1 });
  r.parts.Space = sp; r.ch = [new Float32Array(n), new Float32Array(n)];
}

/** The recording's own timing from its heaviest moment on: { hits: [{ at (s), level }], busy (0..1 at 100 per second) }. */
export async function rhythm(C) {
  const doc = await read([C.x]), t0 = C.bodies[0].at / SR, top = Math.max(...doc.events.map(e => e.peakDb ?? -60), -60);
  const hits = doc.onsets.map(t => ({ at: t - t0, e: doc.events.find(e => t >= e.start - 0.01 && t <= (e.end ?? e.start + (e.dur ?? 0.2))) })).filter(h => h.at > 0.045 && h.at < 2.2).map(h => ({ at: h.at, level: clamp(1 + ((h.e?.peakDb ?? top - 12) - top) / 30, 0.15, 1) }));
  const a = doc.curves.activity, m = Math.max(...a, 1e-6), from = Math.max(0, Math.round(t0 * doc.curves.rate)); return { hits: hits.slice(0, 14), busy: Array.from(a.slice(from), v => v / m), rate: doc.curves.rate };
}
function perform(r, ry) {
  const n = r.ch[0].length, T = r.contact, w = ms(70), crack = r.parts.Crack, again = [new Float32Array(n), new Float32Array(n)];
  ry.hits.forEach((h, k) => {
    const at = T + Math.round(h.at * SR), g = 0.6 * h.level * Math.exp(-h.at / 1.3), side = (k % 2 ? 1 : -1) * Math.min(0.6, 0.2 + 0.08 * k);
    crack.forEach((c, j) => { const p = g * Math.SQRT2 * (j ? Math.sin((side + 1) * Math.PI / 4) : Math.cos((side + 1) * Math.PI / 4)); for (let i = 0; i < w && at + i < n; i++) again[j][at + i] += p * (c[T + i] || 0) * Math.min(1, (w - i) / ms(20)); });
    r.layers.push({ name: 'Crack', at, len: w, gain: g });
  });
  crack.forEach((c, j) => { for (let i = 0; i < n; i++) c[i] += again[j][i]; });
  let e = 0; const curve = new Float32Array(n); for (let i = 0; i < n; i++) { const q = Math.max(0, i - T) / SR * ry.rate, a = Math.floor(q), v = (ry.busy[a] ?? 0) * (1 - (q - a)) + (ry.busy[a + 1] ?? 0) * (q - a); e += (v - e) * (v > e ? 0.002 : 0.0003); curve[i] = i < T + ms(60) ? 1 : 0.18 + 0.95 * e; }
  for (const k of ['Element', 'Tail', 'Shards']) if (r.parts[k]) for (const c of r.parts[k]) for (let i = 0; i < n; i++) c[i] *= curve[i];
}

/** strike(), then the character. Renders in parts, so the result can be handed over in layers. */
export async function strikeAs(character, C, params) {
  const K = CHARACTERS[character] || CHARACTERS.plain, r = strike(C, params, true); if (K === CHARACTERS.plain) return r;
  const soft = clamp(r.outcome.held / Math.max(0.05, r.params.force), 0, 1);        // an absorbed blow stays close and small
  if (K.follow) perform(r, C.rhythm ??= await rhythm(C));
  if (K.goal) await arrange(r, K.goal);
  if (K.wet) await space(r, 'tailverb', { wetDb: K.wet - 8 * soft, t60: 1.4 + 1.4 * r.params.size, holdMs: 30, toneHz: 6000, dryAttacks: true });
  // fire, water and shards are wide already: more would only cancel in mono
  const width = K.width ? Math.round(K.width * (1 - 0.5 * soft) * clamp((likeness(r) - 0.35) / 0.45, 0, 1)) : 0;
  if (width) await space(r, 'widen', { width, where: 'rest', holdMs: 25, lowHz: 150 });
  r.ch = sum(r.parts, r.ch[0].length); r.character = character; return r;
}
