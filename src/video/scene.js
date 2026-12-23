// SPDX-License-Identifier: Apache-2.0
/**
 * The crash-test scene: a dummy throws an element at another dummy, who may hold a guard. Everything drawn is a function
 * of the time from contact, so the same scene plays live on the page and renders frame by frame for a video.
 */
export const TINT = {
  weapon: ['#f2f5f7', '#9aa6b2'], fire: ['#ffb02e', '#ff4a1c'], frost: ['#e9fbff', '#6fd0f5'], water: ['#9fdcff', '#2f8be6'],
  mud: ['#a97a4c', '#6e4a2b'], air: ['#e6f4f0', '#9fc4bb'], lightning: ['#fffbe0', '#ffd21f'], electricity: ['#e3dcff', '#8f73ff'],
  overcharge: ['#ffd9ec', '#ff3f9b'], overheat: ['#ffd08a', '#ff6a00'], implosion: ['#cfc4ff', '#6b56c9'], crystal: ['#d8fff4', '#43d6b5'], arcane: ['#f0d8ff', '#b455ff'],
};
const TAU = Math.PI * 2, lerp = (a, b, u) => a + (b - a) * u, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
/** A fixed random number in 0..1 for particle k and use j. */
const rnd = (k, j = 0) => { const v = Math.sin(k * 127.1 + j * 311.7 + 74.7) * 43758.5453; return v - Math.floor(v); };
const FLIGHT = 0.42, BREAK = 0.09;

/** Jagged line from a to b, reshaped for every `step`. */
function jag(g, x0, y0, x1, y1, amp, step, n = 9) {
  g.beginPath(); g.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const u = i / n, o = (rnd(i, step) - 0.5) * 2 * amp * Math.sin(Math.PI * u), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1; g.lineTo(lerp(x0, x1, u) - dy / L * o, lerp(y0, y1, u) + dx / L * o); }
  g.lineTo(x1, y1); g.stroke();
}

function dummy(g, x, y, s, { lean = 0, armA, armB, head = 0, ink, mark }) {
  g.save(); g.translate(x, y); g.rotate(lean); g.strokeStyle = g.fillStyle = ink; g.lineCap = g.lineJoin = 'round';
  const limb = (w, ...p) => { g.lineWidth = w * s; g.beginPath(); g.moveTo(p[0] * s, p[1] * s); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * s, p[i + 1] * s); g.stroke(); };
  limb(14, -7, -64, -17, -34, -20, -4); limb(14, 8, -64, 21, -36, 19, -4); limb(8, -20, -4, -10, -4); limb(8, 19, -4, 29, -4);
  limb(11, -6, -116, (armA[0] - 6) / 2 - 6, (armA[1] - 116) / 2 + 8, armA[0], armA[1]);
  g.beginPath(); g.roundRect(-18 * s, -128 * s, 36 * s, 70 * s, 14 * s); g.fill();
  limb(11, 6, -114, (armB[0] + 6) / 2 + 3, (armB[1] - 114) / 2 + 10, armB[0], armB[1]);
  const spot = (cx, cy, r) => { for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, k * Math.PI / 2, (k + 1) * Math.PI / 2); g.closePath(); g.fillStyle = k % 2 ? mark[0] : mark[1]; g.fill(); } };
  spot(0, -94 * s, 8 * s);
  g.translate(0, -132 * s); g.rotate(head); g.fillStyle = ink; g.beginPath(); g.arc(0, -21 * s, 21 * s, 0, TAU); g.fill(); spot(2 * s, -21 * s, 14 * s);
  g.restore();
}

/**
 * Draw one scene into the box x, y, w, h.
 * o: { el, outcome ('Attack', 'Deflect', 'Heavy block', 'Absorb', 'Guard break'), t (seconds from contact), ink, mark: [light, dark] }
 */
export function drawScene(g, x, y, w, h, o) {
  const { el, outcome, t, ink } = o, [hot, tint] = TINT[el] || TINT.weapon, s = h / 215, guarded = outcome !== 'Attack', e = Math.max(0, t), mark = o.mark || ['#efb03c', '#141920'];
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
  const y0 = h - 16 * s, ax = Math.min(w * 0.16, 170 * s), dx = w - Math.min(w * 0.24, 230 * s), cy = y0 - 92 * s, hx = guarded ? dx - 74 * s : dx - 16 * s, hand = [ax + 50 * s, y0 - 122 * s];
  const broke = outcome === 'Guard break' && e > BREAK, kick = t < 0 ? 0 : Math.exp(-e * 4) * Math.sin(Math.min(1, e * 12) * Math.PI / 2), push = ({ Attack: 62, Deflect: 5, 'Heavy block': 34, Absorb: 0 }[outcome] ?? (broke ? 58 : 10)) * s;
  g.fillStyle = ink; g.globalAlpha = 0.28; g.fillRect(0, y0, w, 2.5 * s); for (let q = 12 * s; q < w; q += 52 * s) g.fillRect(q, y0 + 7 * s, 26 * s, 2.5 * s); g.globalAlpha = 1;

  /* the dummies */
  const wind = t < -FLIGHT ? ease((t + FLIGHT + 0.35) / 0.35) : 1 - ease((t + FLIGHT) / 0.1), after = ease((t + FLIGHT) / 0.1);
  dummy(g, ax, y0, s, { lean: -0.12 * wind + 0.12 * after * Math.exp(-Math.max(0, t) * 2), armA: [-26, -78], armB: [lerp(lerp(14, -34, wind), 50, after), lerp(lerp(-74, -146, wind), -122, after)], ink, mark });
  const down = (outcome === 'Attack' || broke) ? kick : 0.15 * kick, back = push * (t < 0 ? 0 : 1 - Math.exp(-e * 9)) * (0.45 + 0.55 * Math.exp(-e * 0.8));
  dummy(g, dx + back, y0, s, { lean: 0.42 * down, head: 0.7 * down, armA: guarded ? [-40, -96] : [-26 + 20 * kick, -78 - 40 * kick], armB: guarded ? [-36, -112] : [26, -78 - 46 * kick], ink, mark });

  /* the guard */
  if (guarded) {
    const gx = dx + back, r = (outcome === 'Absorb' ? 76 - 10 * Math.sin(Math.PI * clamp(e * 1.8)) : 76) * s, gy = cy + 6 * s;
    if (!broke) {
      const fl = t < 0 ? 0 : Math.exp(-e * 5), pull = outcome === 'Absorb' && t > 0 ? Math.sin(Math.PI * clamp(e * 1.4)) : 0;
      g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = 8 * s; g.beginPath(); g.arc(gx, gy, r, Math.PI * 0.68, Math.PI * 1.32); g.stroke();
      if (fl + pull > 0.02) { g.strokeStyle = hot; g.globalAlpha = clamp(fl + pull); g.lineWidth = (8 + 14 * fl + 8 * pull) * s; g.beginPath(); g.arc(gx, gy, r, Math.PI * (0.68 + 0.1 * (1 - fl)), Math.PI * (1.32 - 0.1 * (1 - fl))); g.stroke(); g.globalAlpha = 1; }
    } else for (let k = 0; k < 18; k++) { const a = Math.PI * (0.68 + 0.64 * k / 17), u = e - BREAK, v = (110 + 190 * rnd(k)) * s; g.save(); g.translate(gx + r * Math.cos(a) + (Math.cos(a) * 0.4 + (rnd(k, 2) - 0.35) * 1.3) * v * u, Math.min(y0 - 3 * s, gy + r * Math.sin(a) + (rnd(k, 3) - 0.75) * v * 1.4 * u + 420 * s * u * u)); g.rotate(k + (rnd(k, 4) - 0.5) * 16 * Math.min(u, 0.9)); g.fillStyle = k % 3 ? ink : hot; g.fillRect(-10 * s, -4 * s, 20 * s, 8 * s); g.restore(); }
  }

  /* on its way */
  const orb = (px, py, r, a = 1) => { const gr = g.createRadialGradient(px, py, 0, px, py, r * 2.6); gr.addColorStop(0, hot); gr.addColorStop(0.35, tint); gr.addColorStop(1, tint + '00'); g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(px, py, r * 2.6, 0, TAU); g.fill(); g.fillStyle = hot; g.beginPath(); g.arc(px, py, r * 0.75, 0, TAU); g.fill(); g.globalAlpha = 1; };
  const flight = clamp(1 + t / FLIGHT), px = lerp(hand[0], hx, flight), py = lerp(hand[1], cy, flight) - 16 * s * Math.sin(Math.PI * flight);
  g.lineCap = 'round';
  if (t < 0) {
    if (el === 'lightning') { if (t > -0.34) { const u = ease((t + 0.34) / 0.34), st = Math.floor(t * 45); g.strokeStyle = tint; g.globalAlpha = 0.35 + 0.4 * rnd(st, 9); g.lineWidth = 2.5 * s; jag(g, hand[0], hand[1], lerp(hand[0], hx, u), lerp(hand[1], cy, u), 16 * s, st); g.globalAlpha = 1; } else if (t > -0.8) orb(hand[0], hand[1], 5 * s, 0.6); }
    else if (el === 'implosion') { if (t > -0.62) { const u = clamp(1 + t / 0.6); for (let k = 0; k < 26; k++) { const a = rnd(k) * TAU, r = (30 + 130 * rnd(k, 1)) * s * Math.pow(1 - clamp(u * (0.8 + 0.4 * rnd(k, 2))), 1.3); if (t < -0.05) { g.strokeStyle = k % 2 ? hot : tint; g.globalAlpha = 0.25 + 0.6 * u; g.lineWidth = 2.5 * s; g.beginPath(); g.moveTo(hx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(hx + Math.cos(a) * (r + 22 * s * (1 - u) + 4 * s), cy + Math.sin(a) * (r + 22 * s * (1 - u) + 4 * s)); g.stroke(); } } g.globalAlpha = 1; } }
    else if (t > -FLIGHT) {
      for (let k = 14; k > 0; k--) { const u = flight - k * 0.028; if (u > 0) { g.globalAlpha = 0.55 * (1 - k / 15); g.fillStyle = k % 2 ? tint : hot; g.beginPath(); g.arc(lerp(hand[0], hx, u), lerp(hand[1], cy, u) - 16 * s * Math.sin(Math.PI * u) + (rnd(k, Math.floor(t * 30)) - 0.5) * (el === 'air' ? 26 : 12) * s, (9 - k * 0.5) * s, 0, TAU); g.fill(); } } g.globalAlpha = 1;
      orb(px, py, (el === 'overcharge' ? 15 : el === 'mud' ? 13 : 11) * s);
    } else if (t > -1.1) { const u = ease((t + 1.1) / 0.7), r = (el === 'overcharge' ? 16 : 7) * s * u; orb(lerp(ax - 26 * s, hand[0], 0), y0 - 150 * s, r * (1 + 0.12 * Math.sin(t * 70)), 0.9); }
  } else effect(g, { el, outcome, e, s, hx: broke ? hx + 14 * s : hx, cy, hot, tint, ink, y0, w, hand, dx: dx + back, broke });
  g.restore();
}

/** What the element does after contact. The guard decides where it goes: through, back, along the guard, or inward. */
function effect(g, c) {
  const { el, outcome, e, s, hx, cy, hot, tint, y0, hand } = c, held = outcome === 'Absorb', backw = outcome === 'Deflect', strong = held ? 0.55 : backw ? 0.6 : outcome === 'Heavy block' ? 0.65 : 1;
  const T = outcome === 'Guard break' ? Math.max(0, e - BREAK) : e;
  // a particle's place: u of its life, thrown out (or drawn in when absorbed)
  const p = (k, life, speed, grav = 0, delay = 0) => { const u = (T - delay * rnd(k, 5)) / (life * (0.6 + 0.4 * rnd(k, 6))); if (u <= 0 || u >= 1) return null; let a = rnd(k) * TAU; if (backw) a = Math.PI * (0.82 + 0.62 * rnd(k)); else if (!held) a = lerp(a, (rnd(k) - 0.5) * 2.2, 0.55); const v = speed * (0.35 + 0.65 * rnd(k, 1)) * s, r = held ? v * 0.75 * Math.pow(1 - u, 1.6) : v * (1 - Math.exp(-3.2 * u)); return { u, x: hx + Math.cos(a) * r, y: Math.min(y0, cy + Math.sin(a) * r + (held ? 0 : grav * s * u * u)), a, k }; };
  const flash = Math.exp(-e * 11); if (flash > 0.03) { const R = (held ? 40 : 95) * s * (0.6 + 0.6 * (1 - flash)); const gr = g.createRadialGradient(hx, cy, 0, hx, cy, R); gr.addColorStop(0, hot); gr.addColorStop(0.4, tint + 'aa'); gr.addColorStop(1, tint + '00'); g.globalAlpha = flash * strong; g.fillStyle = gr; g.beginPath(); g.arc(hx, cy, R, 0, TAU); g.fill(); g.globalAlpha = 1; }
  if (backw && e < 0.8 && el !== 'lightning' && el !== 'implosion') { const bx = hx - 620 * s * e, by = cy - 300 * s * e; for (let k = 0; k < 9; k++) { g.globalAlpha = (1 - e / 0.8) * (1 - k / 9); g.fillStyle = k % 2 ? tint : hot; g.beginPath(); g.arc(bx + k * 11 * s, by + k * 5.5 * s, (9 - k * 0.7) * s, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  const dot = (q, r, col, al) => { g.globalAlpha = al; g.fillStyle = col; g.beginPath(); g.arc(q.x, q.y, Math.max(0.3, r), 0, TAU); g.fill(); };
  const N = n => Math.round(n * strong);
  switch (el) {
    case 'fire': for (let k = 0; k < N(70); k++) { const q = p(k, 1.3, 105, -150, 0.45); if (q) dot(q, (17 - 15 * q.u) * s * (0.5 + 0.8 * rnd(k, 3)), q.u < 0.3 ? hot : q.u < 0.65 ? tint : '#7a2a1c', 0.8 * (1 - q.u)); } for (let k = 100; k < 100 + N(26); k++) { const q = p(k, 1.5, 200, -170, 0.7); if (q) dot(q, 2.6 * s, hot, 1 - q.u); } break;
    case 'frost': { const G = ease(T / (held ? 0.35 : 0.95)), fade = held ? Math.exp(-3 * Math.max(0, T - 0.35)) : 1 - ease((T - 1.5) / 0.6); g.strokeStyle = tint; g.globalAlpha = 0.95 * fade; for (let b = 0; b < N(15); b++) { const a = backw ? Math.PI * (0.8 + 0.6 * rnd(b)) : b / N(15) * TAU + rnd(b, 7) * 0.3, L = (58 + 88 * rnd(b, 1)) * s * clamp(G * 1.3 - 0.3 * rnd(b, 2)); if (L < 2) continue; const ex = hx + Math.cos(a) * L, ey = Math.min(y0, cy + Math.sin(a) * L); g.strokeStyle = b % 2 ? tint : hot; g.lineWidth = 3.4 * s; g.beginPath(); g.moveTo(hx, cy); g.lineTo(ex, ey); g.stroke(); g.lineWidth = 2 * s; for (let j = 1; j < 5; j++) { const v = j / 5, l = L * 0.32 * (1 - v * 0.5); for (const d of [-0.9, 0.9]) { g.beginPath(); g.moveTo(lerp(hx, ex, v), lerp(cy, ey, v)); g.lineTo(lerp(hx, ex, v) + Math.cos(a + d) * l, Math.min(y0, lerp(cy, ey, v) + Math.sin(a + d) * l)); g.stroke(); } } } g.globalAlpha = 1; for (let k = 0; k < N(34); k++) { const q = p(k, 1.5, 150, 60, 0.8); if (q) { g.save(); g.translate(q.x, q.y); g.rotate(q.a + q.u * 3); g.globalAlpha = 1 - q.u; g.fillStyle = hot; g.fillRect(-3 * s, -1.4 * s, 6 * s, 2.8 * s); g.restore(); } } break; }
    case 'water': for (let k = 0; k < N(90); k++) { const q = p(k, 1.15, 175, 260, 0.12); if (q) dot(q, (5.5 - 2.5 * q.u) * s * (0.4 + rnd(k, 3)), k % 3 ? tint : hot, 0.95 * (1 - q.u * q.u)); } for (let j = 0; j < 3; j++) { const u = clamp((T - 0.1 * j) / 0.6); if (u > 0 && u < 1 && !held) { g.strokeStyle = tint; g.globalAlpha = 1 - u; g.lineWidth = 3 * s; g.beginPath(); g.ellipse(hx + 20 * s, y0 - 2 * s, 95 * s * u, 9 * s * u, 0, 0, TAU); g.stroke(); } } break;
    case 'mud': for (let k = 0; k < N(34); k++) { const q = p(k, 1.5, 100, 210, 0.1); if (q) { g.globalAlpha = 1 - q.u ** 4; g.fillStyle = k % 3 ? tint : hot; g.beginPath(); g.ellipse(q.x, q.y, (13 - 6 * q.u) * s * (0.4 + rnd(k, 3)), (9 + 8 * q.u) * s * (0.4 + rnd(k, 3)), 0, 0, TAU); g.fill(); } } g.globalAlpha = 1 - ease((T - 1) / 0.6); g.fillStyle = tint; for (let k = 0; k < 6; k++) { const L = (12 + 46 * rnd(k, 2)) * s * ease(T / 1.2); g.beginPath(); g.roundRect(hx + (k - 3) * 7 * s, cy - 12 * s + rnd(k) * 16 * s, 6.5 * s, 10 * s + L * strong, 4 * s); g.fill(); } break;
    case 'air': for (let k = 0; k < N(13); k++) { const u = clamp((T - 0.07 * k * 0.6) / 0.75); if (u <= 0 || u >= 1) continue; const R = (28 + 150 * u * (0.5 + 0.5 * rnd(k))) * s, a0 = rnd(k, 2) * TAU + u * 3.4, dir = backw ? -1 : 1; g.strokeStyle = k % 2 ? tint : hot; g.globalAlpha = 0.85 * Math.sin(Math.PI * u); g.lineWidth = (5 - 3.5 * u) * s; g.beginPath(); g.ellipse(hx + dir * 70 * s * u * (held ? 0 : 1), cy - 18 * s * u, held ? R * (1 - u) : R, (held ? R * (1 - u) : R) * 0.45, rnd(k, 4) - 0.5, a0, a0 + 2.1); g.stroke(); } break;
    case 'lightning': { const st = [0, 0.07, 0.15, 0.24]; st.forEach((q, j) => { const a = Math.exp(-(e - q) * 13); if (e < q || a < 0.04) return; g.strokeStyle = tint; g.globalAlpha = a * 0.5; g.lineWidth = 13 * s; jag(g, hand[0], hand[1], hx, cy, 34 * s, j + 3); g.strokeStyle = hot; g.globalAlpha = a; g.lineWidth = 4.5 * s; jag(g, hand[0], hand[1], hx, cy, 34 * s, j + 3); }); for (let k = 0; k < N(12); k++) { const on = rnd(k, Math.floor(e * 26)) > 0.5 && e < 0.7, a = backw ? Math.PI * (0.75 + 0.7 * rnd(k)) : rnd(k) * TAU, L = (50 + 80 * rnd(k, 1)) * s * (held ? 0.6 : 1); if (on) { g.strokeStyle = k % 2 ? hot : tint; g.globalAlpha = 1 - e / 0.7; g.lineWidth = 2.6 * s; jag(g, hx, cy, hx + Math.cos(a) * L, Math.min(y0, cy + Math.sin(a) * L), 13 * s, k + Math.floor(e * 26), 6); } } break; }
    case 'electricity': case 'overcharge': { const D = 1.1, st = Math.floor(e * 24); if (el === 'overcharge') for (let j = 0; j < 3; j++) { const u = clamp((T - 0.09 * j) / 0.65); if (u > 0 && u < 1) { g.strokeStyle = j ? tint : hot; g.globalAlpha = 1 - u; g.lineWidth = (10 - 8 * u) * s; g.beginPath(); g.arc(hx, cy, (held ? 110 * (1 - u) : 150 * u) * s, backw ? Math.PI * 0.6 : 0, backw ? Math.PI * 1.4 : TAU); g.stroke(); } } if (e < D) for (let k = 0; k < N(11); k++) { if (rnd(k, st) < 0.3 + 0.6 * e / D) continue; const bx = c.dx + (rnd(k, st + 1) - 0.5) * 60 * s, by = y0 - (20 + 150 * rnd(k, st + 2)) * s, fx = backw || held || outcome === 'Heavy block' ? hx + (rnd(k, st + 5) - 0.5) * 14 * s : bx + (rnd(k, st + 3) - 0.5) * 90 * s, fy = backw || held || outcome === 'Heavy block' ? cy + (rnd(k, st + 6) - 0.5) * 120 * s : by + (rnd(k, st + 4) - 0.5) * 80 * s; g.strokeStyle = k % 2 ? hot : tint; g.globalAlpha = 1 - 0.7 * e / D; g.lineWidth = 3 * s; if (backw || held || outcome === 'Heavy block') jag(g, hx, cy, fx, fy, 12 * s, st + k, 6); else jag(g, bx, by, fx, fy, 14 * s, st + k, 6); } break; }
    case 'overheat': { const H = Math.sin(Math.PI * clamp(T / 1.7)); const R = 100 * s * strong; const gr = g.createRadialGradient(hx + 20 * s, cy, 0, hx + 20 * s, cy, R); gr.addColorStop(0, tint); gr.addColorStop(1, tint + '00'); g.globalAlpha = 0.75 * H * (0.85 + 0.15 * Math.sin(e * 60)); g.fillStyle = gr; g.beginPath(); g.arc(hx + 20 * s, cy, R, 0, TAU); g.fill(); for (let k = 0; k < N(46); k++) { const q = p(k, 1.2, 50, -190, 1.1); if (q) dot(q, (5 + 19 * q.u) * s, q.u < 0.15 ? hot : '#cfd8dd', 0.3 * (1 - q.u)); } break; }
    case 'implosion': { const reb = [0, 0.16, 0.27, 0.35]; reb.forEach((q, j) => { const u = clamp((e - q) / 0.4); if (u > 0 && u < 1) { g.strokeStyle = j % 2 ? hot : tint; g.globalAlpha = (1 - u) * (1 - 0.2 * j); g.lineWidth = (12 - 10 * u) * s; g.beginPath(); g.arc(hx, cy, (held ? 60 * (1 - u) : 120 - 22 * j) * (held ? 1 : u) * s, 0, TAU); g.stroke(); } }); const r = 24 * s * Math.exp(-e * 4); g.globalAlpha = 1; g.fillStyle = '#07060d'; g.beginPath(); g.arc(hx, cy, r, 0, TAU); g.fill(); for (let k = 0; k < N(30); k++) { const q = p(k, 0.9, 120, 120, 0.2); if (q) dot(q, 3 * s, k % 2 ? hot : tint, 1 - q.u); } break; }
    case 'arcane': { const u = clamp(T / 1.3), R = (held ? 90 * (1 - ease(u)) + 8 : 30 + 78 * ease(u * 2)) * s * (backw ? 0.7 : 1); if (u < 1) { g.save(); g.translate(hx, cy); g.rotate(e * 1.8); g.strokeStyle = tint; g.globalAlpha = 1 - u; g.lineWidth = 4 * s; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); g.strokeStyle = hot; g.lineWidth = 2.5 * s; for (let j = 0; j < 2; j++) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = i / 3 * TAU + j * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); } g.stroke(); } g.restore(); } for (let k = 0; k < N(30); k++) { const q = p(k, 1.3, 140, -60, 0.5); if (q) dot(q, 3.4 * s * (1 - q.u), hot, 1 - q.u); } break; }
    default: for (let k = 0; k < N(el === 'crystal' ? 40 : 46); k++) { const q = p(k, 0.95, 190, 190, el === 'crystal' ? 0.3 : 0.05); if (!q) continue; g.save(); g.translate(q.x, q.y); g.rotate(el === 'crystal' ? q.a + q.u * 5 : q.a); g.globalAlpha = 1 - q.u; g.fillStyle = k % 2 ? hot : tint; if (el === 'crystal') { const r = (9 - 3 * q.u) * s; g.beginPath(); g.moveTo(-r, 0); g.lineTo(0, -r * 0.45); g.lineTo(r * 1.5, 0); g.lineTo(0, r * 0.45); g.closePath(); g.fill(); } else g.fillRect(-12 * s * (1 - q.u), -1.7 * s, 24 * s * (1 - q.u), 3.4 * s); g.restore(); }
  }
  g.globalAlpha = 1;
}
