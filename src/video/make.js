// SPDX-License-Identifier: Apache-2.0
/** Turn a film plan (rows of [style, outcome]) and a cast recording into a film: every scene rendered and levelled together. */
import { FAMILY, ELEMENT_NAMES, strike, finish } from '../engine/impactify.js';

/** The engine's settings for an outcome by name, at a given force. */
export function guardFor(label, force = 0.85) {
  const f = FAMILY.find(q => q.label === label) || FAMILY[0];
  return { force: Math.max(force, f.minForce || 0), guard: f.guard === null ? Math.min(1, force + 0.05) : f.guard, give: f.give };
}
export const OUTCOMES = FAMILY.map(f => f.label);

/** cast: from cast(); source: { ch, sr } to play first; base: size, tail, lead, original, power, seed. */
export function makeFilm({ title, sourceName, source, cast, rows, base = {} }) {
  const done = finish(rows.map(([el, outcome]) => strike(cast, { size: 0.65, tail: 0.45, lead: 0.55, original: 0.25, power: 0.85, seed: 1, ...base, element: el, ...guardFor(outcome) })));
  return { title, sourceName, source, rows: rows.map(([el, outcome], i) => ({ el, outcome, style: ELEMENT_NAMES[el], r: done[i] })) };
}
