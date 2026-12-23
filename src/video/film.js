// SPDX-License-Identifier: Apache-2.0
/**
 * Short vertical films for social media: the plain recording first, then three or four scenes stacked in rows and played
 * one after another, then all of them once more in quick succession. The picture is a function of time (drawFilm) and
 * the sound is mixed in one go (filmAudio), so the page can play and record a film and scripts/film.mjs can render it.
 *
 * Everything that matters sits in the middle 4:5 of the 9:16 version, because feeds and profile grids crop to that.
 */
import * as D from '../vendor/sfxworkbench/dsp/index.js';
import { SR } from '../engine/kit.js';
import { drawScene, TINT } from './scene.js';
import { LOGO } from './logo.js';

export const FORMATS = {
  '4:5': { w: 1080, h: 1350, name: 'Instagram feed (4:5)' },
  '9:16': { w: 1080, h: 1920, name: 'Reels, Stories, Shorts (9:16)' },
};
const C = { bg: '#101317', panel: '#171b21', well: '#1e232a', ink: '#e1e6ec', muted: '#9aa5b2', line: '#2c333c', accent: '#efb03c', logo: '#d7f4ee' };
const DISPLAY = '"Chakra Petch", "Arial Narrow", system-ui, sans-serif', BODY = '"IBM Plex Sans", system-ui, sans-serif';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };

/**
 * When everything happens. film: { title, sourceName, source: { ch, sr }, rows: [{ el, outcome, style, r }] } where r is
 * a finished strike (ch at 48 kHz, contact in samples).
 */
export function timeline(film) {
  const src = Math.min(2, D.len(film.source.ch) / film.source.sr), T = { src: 0.5, srcEnd: 0.5 + src, rows: [], recap: [], end: 0 };
  let t = T.srcEnd + 0.35;
  for (const r of film.rows) { const len = r.r.ch[0].length / SR, dur = Math.min(2.6, Math.max(1.5, len + 0.12)); T.rows.push({ at: t, contact: t + r.r.contact / SR, end: t + dur }); t += dur; }
  t += 0.15; film.rows.forEach((r, i) => { const c = t + 0.45 + i * 0.36; T.recap.push(c); }); T.recapAt = t; T.end = T.recap[T.recap.length - 1] + 2.1;
  return T;
}

/** The whole soundtrack, stereo at 48 kHz. Its peak stays 2 dB below full scale, which leaves room for AAC encoding. */
export function filmAudio(film, T = timeline(film)) {
  const n = Math.ceil(T.end * SR), L = new Float32Array(n), R = new Float32Array(n);
  const put = (ch, at, g, from = 0) => { const a = Math.round(at * SR) - from, r = ch[1] || ch[0]; for (let i = from; i < ch[0].length; i++) { const j = a + i; if (j < 0 || j >= n) continue; const f = Math.min(1, (i - from) / 96); L[j] += ch[0][i] * g * f; R[j] += r[i] * g * f; } };
  const s = D.matchPeak(film.source.sr === SR ? film.source.ch : D.resample(film.source.ch, film.source.sr, SR), 0.5), cut = Math.round((T.srcEnd - T.src) * SR); put(s.map(c => { const o = c.slice(0, cut), f = Math.min(o.length, 2400); for (let i = 0; i < f; i++) o[o.length - 1 - i] *= i / f; return o; }), T.src, 1);
  film.rows.forEach((r, i) => { put(r.r.ch, T.rows[i].at, 0.9); put(r.r.ch, T.recap[i], 0.8, Math.max(0, r.r.contact - Math.round((i ? 0.06 : 0.35) * SR))); });
  for (const c of [L, R]) for (let i = 0; i < n; i++) c[i] = Math.tanh(1.15 * c[i]) * Math.min(1, (n - i) / (0.25 * SR));
  return D.matchPeak([L, R], D.dbToLin(-2));
}

const waves = new WeakMap();
/** Peak outline of a sound in `m` columns, normalised. */
function outline(ch, m, secs = 0, sr = SR) { let q = waves.get(ch); if (q && q.length === m) return q; const n = secs ? Math.round(secs * sr) : ch[0].length; q = new Float32Array(m); let mx = 1e-6; for (let k = 0; k < m; k++) { let v = 0; for (let i = Math.floor(k * n / m), e = Math.floor((k + 1) * n / m); i < e; i++) for (const c of ch) v = Math.max(v, Math.abs(c[i] || 0)); q[k] = v; mx = Math.max(mx, v); } for (let k = 0; k < m; k++) q[k] /= mx; waves.set(ch, q); return q; }
function wave(g, q, x, y, w, h, u, on, off) { const s = w / q.length; for (let k = 0; k < q.length; k++) { g.fillStyle = k / q.length <= u ? on : off; const v = Math.max(2, q[k] * h); g.fillRect(x + k * s, y - v / 2, Math.max(1.5, s * 0.58), v); } }
function text(g, s, x, y, font, color, align = 'left', max = 0) { g.font = font; g.fillStyle = color; g.textAlign = align; if (max) { let z = parseFloat(font.match(/(\d+)px/)[1]); while (g.measureText(s).width > max && z > 14) { z -= 2; g.font = font.replace(/\d+px/, z + 'px'); } } g.fillText(s, x, y); }
let logoPath = null;
function logo(g, right, y, h, color) { logoPath ??= new Path2D(LOGO.d); const k = h / LOGO.h; g.save(); g.translate(right - LOGO.w * k, y); g.scale(k, k); g.fillStyle = color; g.fill(logoPath, 'evenodd'); g.restore(); }
function mark(g, x, y, k) { g.fillStyle = C.accent; g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.moveTo(0, 9); g.lineTo(6, 9); g.lineTo(9, 0); g.lineTo(12, 18); g.lineTo(15, 9); g.lineTo(26, 9); g.strokeStyle = C.accent; g.lineWidth = 2.4; g.lineJoin = 'miter'; g.stroke(); g.restore(); }

/** Draw the film at time t. W x H pixels; format taken from the shape. */
export function drawFilm(g, W, H, t, film, T = timeline(film)) {
  const k = W / 1080, tall = H / W > 1.5, top = tall ? (H - 1350 * k) / 2 : 0, X = 44 * k, IW = W - 2 * X, n = film.rows.length;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = C.bg; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
  if (tall) { mark(g, X, top - 62 * k, 2 * k); text(g, 'IMPACTIFY', X + 68 * k, top - 30 * k, `600 ${40 * k}px ${DISPLAY}`, C.ink); text(g, 'eigensound.com', W / 2, top + 1350 * k + 40 * k, `600 ${38 * k}px ${DISPLAY}`, C.ink, 'center'); }
  // title and logo
  text(g, film.title, X, top + 82 * k, `600 ${58 * k}px ${DISPLAY}`, C.ink, 'left', IW - 300 * k); logo(g, W - X, top + 41 * k, 46 * k, C.logo);
  // the recording
  const sy = top + 118 * k, sh = 132 * k, son = t >= T.src - 0.1 && t < T.srcEnd + 0.1;
  g.fillStyle = C.panel; g.beginPath(); g.roundRect(X, sy, IW, sh, 6 * k); g.fill(); g.strokeStyle = son ? C.accent : C.line; g.lineWidth = (son ? 4 : 2) * k; g.stroke();
  text(g, film.sourceName, X + 24 * k, sy + 42 * k, `600 ${30 * k}px ${BODY}`, son || t > T.srcEnd ? C.ink : C.muted, 'left', IW * 0.6); text(g, 'the recording', W - X - 24 * k, sy + 42 * k, `400 ${26 * k}px ${BODY}`, C.muted, 'right');
  const su = clamp((t - T.src) / (T.srcEnd - T.src)); wave(g, outline(film.source.ch, 150, T.srcEnd - T.src, film.source.sr), X + 24 * k, sy + 90 * k, IW - 48 * k, 56 * k, t < T.src ? -1 : su, C.accent, '#3a434e');
  // rows
  const ry = sy + sh + 16 * k, foot = 74 * k, rh = (top + 1350 * k - foot - ry - (n - 1) * 14 * k) / n;
  film.rows.forEach((r, i) => {
    const q = T.rows[i], y = ry + i * (rh + 14 * k), live = t >= q.at && t < q.end, rec = t >= T.recapAt, hitR = T.recap[i], pulse = rec ? clamp(1 - Math.abs(t - hitR - 0.12) / 0.5) : 0, seen = t >= q.at, on = live || (rec && t > hitR - 0.45 && t < hitR + 1.6);
    const st = rec ? t - hitR : seen ? t - q.contact : -9, el = TINT[r.el] || TINT.weapon, hue = { weapon: C.accent, mud: '#c79260', implosion: '#9d8aff' }[r.el] || el[1];
    g.save(); g.beginPath(); g.roundRect(X, y, IW, rh, 6 * k); g.fillStyle = on ? C.well : C.panel; g.fill(); g.save(); g.clip();
    g.globalAlpha = on ? 1 : seen ? 0.62 : 0.34; drawScene(g, X, y, IW, rh, { el: r.el, outcome: r.outcome, t: Math.min(st, 2.4), ink: on ? C.ink : '#b9c3cd', mark: [C.accent, C.bg] }); g.restore();
    // label: appears with the row, so the viewer reads what they are about to hear
    g.globalAlpha = seen ? 1 : 0; const lx = X + IW * 0.265, sl = live ? (1 - ease((t - q.at) / 0.16)) * 26 * k : 0; g.save(); g.beginPath(); g.rect(X, y, IW * 0.66, rh); g.clip();
    const big = r.el === 'weapon' ? r.outcome : r.style; text(g, big, lx - sl, y + 50 * k, `600 ${44 * k}px ${DISPLAY}`, hue); const bw = g.measureText(big).width; if (big !== r.outcome) text(g, r.outcome, lx - sl + bw + 16 * k, y + 50 * k, `500 ${29 * k}px ${BODY}`, C.ink); g.restore();
    g.globalAlpha = 1; g.lineWidth = (on ? 4 + 5 * pulse : 2) * k; g.strokeStyle = on ? hue : C.line; g.beginPath(); g.roundRect(X, y, IW, rh, 6 * k); g.stroke(); g.restore();
    const wu = live ? (t - q.at) * SR / r.r.ch[0].length : rec ? (t - hitR + r.r.contact / SR) * SR / r.r.ch[0].length : t >= q.end ? 1 : -1; if (seen) { g.globalAlpha = on ? 1 : 0.5; wave(g, outline(r.r.ch, 96), lx, y + rh - 46 * k, IW * 0.35, 46 * k, wu, hue, '#46505c'); g.globalAlpha = 1; }
  });
  text(g, tall ? 'Weapon and spell impacts from any recording' : 'Impactify  ·  eigensound.com', W / 2, top + 1350 * k - 26 * k, `500 ${30 * k}px ${BODY}`, t >= T.recapAt ? C.ink : C.muted, 'center');
}

/** Ready-made films. rows: [style id, outcome]. */
export const FILM_IDEAS = {
  outcomes: { title: 'One can. Four outcomes.', rows: [['weapon', 'Attack'], ['weapon', 'Deflect'], ['weapon', 'Absorb'], ['weapon', 'Guard break']] },
  elements: { title: 'One can. Four elements.', rows: [['fire', 'Attack'], ['frost', 'Guard break'], ['water', 'Deflect'], ['lightning', 'Attack']] },
  states: { title: 'One can. Too much power.', rows: [['overcharge', 'Attack'], ['overheat', 'Heavy block'], ['implosion', 'Attack']] },
  earth: { title: 'One can. Air, mud, ice.', rows: [['air', 'Attack'], ['mud', 'Attack'], ['frost', 'Absorb'], ['crystal', 'Guard break']] },
};
