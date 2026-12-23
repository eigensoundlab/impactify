// SPDX-License-Identifier: Apache-2.0
/** The page: sound, Force and Guard map, styles and settings, and the tools below (set, film, context, listening test). */
import * as D from './vendor/sfxworkbench/dsp/index.js';
import * as I from './engine/impactify.js';
import { ELEMENTS } from './engine/elements.js';
import { CHARACTERS, PLAYHEAD_VERSION, strikeAs } from './playhead/character.js';
import { workbenchLink } from './send.js';
import { SOUNDS } from './sounds.js';
import { drawScene } from './video/scene.js';
import { FORMATS, FILM_IDEAS, timeline, filmAudio, drawFilm } from './video/film.js';
import { makeFilm, guardFor, OUTCOMES } from './video/make.js';
import { LOGO } from './video/logo.js';
import { VERSION } from './version.js';

/** SFX Workbench's "Shotgun boom" weapon preset, for comparison. */
const PRESET = [{"type":"pitch","on":true,"p":{"st":-4,"sweep":false,"end":-12,"curve":"lin"}},{"type":"transient","on":true,"p":{"attack":50,"sustain":10}},{"type":"distort","on":true,"p":{"type":"soft","drive":14,"mix":40}},{"type":"eq","on":true,"p":{"lowGain":5,"lowFreq":90,"midGain":-3,"midFreq":500,"midQ":1,"highGain":0,"highFreq":6000}},{"type":"reverb","on":true,"p":{"size":75,"damp":60,"predelay":10,"mix":25,"tail":2,"width":100}},{"type":"normalize","on":true,"p":{"target":-1}}];
const $ = s => document.querySelector(s), css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const names = Object.keys(I.ELEMENT_NAMES), STYLES = names.filter(k => k !== 'weapon'), pick = a => a[Math.floor(Math.random() * a.length)], tick = () => new Promise(r => setTimeout(r, 20));
const P = { force: 0.8, guard: 0, give: 0.15, size: 0.6, tail: 0.4, lead: 0.5, original: 0.25, power: 0.75, element: 'weapon', seed: 1 };
let character = 'plain';
const cache = new Map(), own = new Map();
let key = 'can', cur = null, set = null, ac = null, nodes = [], stale = true, toastT = 0;

function toast(t, err = false) { const e = $('#toast'); e.textContent = t; e.className = 'toast' + (err ? ' is-err' : ''); e.hidden = !t; clearTimeout(toastT); if (t) toastT = setTimeout(() => { e.hidden = true; }, err ? 7000 : 3500); }
const fail = e => { console.error(e); toast(e.message || 'Something went wrong. Try another sound.', true); };
/** Run a slow action from a button: shows that it works, reports errors. */
const act = (id, fn) => { const b = $(id); b.addEventListener('click', async () => { if (b.disabled) return; b.disabled = true; try { await tick(); await fn(b); } catch (e) { fail(e); } finally { b.disabled = false; } }); };

/* ---------- audio ---------- */
const audio = () => { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); return ac; };
function play(ch, sr, when = 0, keep = false, to = null) {
  audio(); if (!keep) stop();
  const b = ac.createBuffer(ch.length, ch[0].length, sr); ch.forEach((c, i) => b.copyToChannel(c instanceof Float32Array ? c : Float32Array.from(c), i));
  const n = ac.createBufferSource(); n.buffer = b; n.connect(ac.destination); if (to) n.connect(to); const at = ac.currentTime + 0.03 + when; n.start(at); nodes.push(n); return { at, end: at + b.duration };
}
function stop() { for (const n of nodes) { try { n.stop(); } catch { /* ended */ } } nodes = []; }
async function decode(buf) {
  const w = D.decodeAudioFile(buf.slice(0)); if (w) return { sr: w.sr, ch: w.ch };
  const b = await audio().decodeAudioData(buf); return { sr: b.sampleRate, ch: Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice()) };
}
/** A file from sounds/: fetched, or taken from the page itself in the offline build. */
async function soundFile(id) {
  const packed = globalThis.IMPACTIFY_SOUNDS && globalThis.IMPACTIFY_SOUNDS[id];
  if (packed) return Uint8Array.from(atob(packed), c => c.charCodeAt(0)).buffer;
  const r = await fetch(`sounds/${id}.wav`); if (!r.ok) throw new Error('This test sound could not be loaded. Reload the page, or open your own sound.'); return r.arrayBuffer();
}
async function load(k) { if (!cache.has(k)) { const s = await decode(await soundFile(k)); s.cast = I.cast(s.ch, s.sr); cache.set(k, s); } return cache.get(k); }
const shortName = k => own.get(k) || SOUNDS.find(s => s.id === k)?.short || k;

/* ---------- saving ---------- */
/** The page can also run as a Claude artifact, where files are saved through a capability; elsewhere it is a plain download. */
const artifact = window.claude && window.claude.use ? window.claude.use('downloads').catch(() => null) : null;
async function save(name, data, type) {
  if (artifact) { const d = await artifact; if (!d) throw new Error('Saving is not available in this view.'); if (/\.wav$/.test(name)) { data = D.zip([{ name, data }]); name = name.replace(/\.wav$/, '.zip'); } await d.save({ filename: name, data }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const slug = s => String(s).toLowerCase().replace(/\.[^.]+$/, '').replace(/\s*\(.*$/, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'sound';
const wavOf = r => D.encodeWav(r.ch, I.SR, 24, false);

/* ---------- the map ---------- */
const guardAt = v => (v > 0.86 ? 0 : 0.02 + 0.98 * (1 - v / 0.86));
function fit(c) { const W = c.clientWidth, H = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return null; c.width = Math.round(W * d); c.height = Math.round(H * d); const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return { g, W, H }; }
function drawPad() {
  const v = fit($('#pad')); if (!v) return; const { g, W, H } = v, S = 3, sum = {};
  const tone = { Hit: [css('--accent'), css('--accent-ink')], 'Guard break': [css('--wave'), css('--bg')], 'Heavy block': [css('--wave-out'), css('--bg')], Deflect: [css('--well'), css('--ink')], Absorb: [css('--well'), css('--ink')] };
  for (let y = 0; y < H; y += S) for (let x = 0; x < W; x += S) { const n = I.outcome({ force: 0.1 + 0.9 * (x + 1.5) / W, guard: guardAt((y + 1.5) / H), give: P.give }).name; g.fillStyle = tone[n][0]; g.fillRect(x, y, S + 0.5, S + 0.5); const s = sum[n] ??= [0, 0, 0]; s[0] += x; s[1] += y; s[2]++; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [n, s] of Object.entries(sum)) { g.save(); g.fillStyle = tone[n][1]; g.font = `600 ${n === 'Heavy block' ? (W < 460 ? 14 : 18) : 22}px ${css('--f-display')}`; g.translate(n === 'Heavy block' ? s[0] / s[2] : Math.min(W - 76, Math.max(76, s[0] / s[2])), s[1] / s[2] + 2); if (n === 'Heavy block') g.rotate(-Math.atan2(0.86 * H * 0.9, W)); g.fillText(n, 0, 0); g.restore(); }
  g.font = `12px ${css('--f-mono')}`; g.textAlign = 'right'; g.fillStyle = tone.Hit[1]; g.fillText('Force →', W - 10, H - 12); g.textAlign = 'left'; g.fillStyle = css('--muted'); g.fillText('↑ Guard', 10, 15);
  const px = (P.force - 0.1) / 0.9 * W, py = P.guard < 0.02 ? H * 0.93 : H * 0.86 * (1 - (P.guard - 0.02) / 0.98), r = 12;
  g.beginPath(); g.arc(px, py, r + 4, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(px, py, r + 2, 0, 7); g.fillStyle = '#141920'; g.fill(); for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(px, py); g.arc(px, py, r, q * Math.PI / 2, (q + 1) * Math.PI / 2); g.closePath(); g.fillStyle = q % 2 ? '#efb03c' : '#141920'; g.fill(); }
}
{ const c = $('#pad'); let on = false; const at = e => { const r = c.getBoundingClientRect(); P.force = 0.1 + 0.9 * D.clamp((e.clientX - r.left) / r.width, 0, 1); P.guard = guardAt(D.clamp((e.clientY - r.top) / r.height, 0, 1)); stale = true; drawPad(); };
  c.addEventListener('pointerdown', e => { on = true; c.setPointerCapture(e.pointerId); at(e); }); c.addEventListener('pointermove', e => { if (on) at(e); }); c.addEventListener('pointerup', () => { if (on) { on = false; clearSet(); go(); } }); c.addEventListener('pointercancel', () => { on = false; });
  c.addEventListener('keydown', e => { const k = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key]; if (k) { e.preventDefault(); P.force = D.clamp(P.force + k[0], 0.1, 1); P.guard = D.clamp(P.guard + k[1], 0, 1); stale = true; drawPad(); } else if (e.key === 'Enter') go(); }); }

/* ---------- one sound ---------- */
const now = () => JSON.stringify([key, character, P]);
let job = 0, plays = 0, last = null;
/** Render the current settings. Playhead's characters take a second or two; settings changed meanwhile win. */
function render() {
  if (!stale && cur) return last || Promise.resolve(cur);
  const id = ++job, sig = now(), k = key, ch = character, p = { ...P };
  last = (async () => {
    if (ch !== 'plain') $('#stat').textContent = 'Playhead is reading the layers…';
    await tick(); const s = await load(k), [f] = I.finish([await strikeAs(ch, s.cast, p)]); if (id !== job) return last;
    cur = Object.assign(f, { name: `${slug(shortName(k))}_${p.element}_${slug(f.outcome.name)}${ch === 'plain' ? '' : '_' + ch}_${p.seed}` }); stale = now() !== sig; show(); return cur;
  })();
  last.catch(() => { if (id === job) last = null; }); return last;
}
async function go() { const n = ++plays; try { const f = await render(); if (n === plays) play(f.ch, I.SR); } catch (e) { fail(e); } }
function wave(c, r, layers) {
  const v = fit(c); if (!v) return; const { g, W, H } = v, n = r.ch[0].length, top = layers ? H * 0.56 : H, mid = top / 2; g.fillStyle = css('--wave-out');
  for (let x = 0; x < W; x++) { let m = 0; for (let i = Math.floor(x * n / W), e = Math.floor((x + 1) * n / W); i < e; i++) m = Math.max(m, Math.abs(r.ch[0][i]), Math.abs(r.ch[1][i])); g.fillRect(x, mid - Math.max(0.5, m * mid * 0.94), 1, Math.max(1, 1.88 * m * mid)); }
  if (!layers) return; g.fillStyle = css('--accent'); g.fillRect(r.contact / n * W - 1, 0, 2, H);
  const nm = [...new Set(r.layers.map(l => l.name))], h = (H - top - 4) / nm.length; nm.forEach((q, k) => { for (const l of r.layers.filter(z => z.name === q)) { g.fillStyle = css(l.element ? '--accent-text' : '--muted'); g.fillRect(l.at / n * W, top + k * h + h * 0.25, Math.max(2, Math.min(W, l.len / n * W)), Math.max(1.5, h * 0.45)); } });
}
function show() {
  wave($('#wave'), cur, true); const c = cur.checks, warn = c.latencyMs > 5 ? 'Slow start' : c.monoLossDb < -4 ? 'Loses level in mono' : c.subShare > 0.5 ? 'Mostly sub: weak on small speakers' : 'Ready';
  $('#stat').textContent = `${cur.outcome.name}. ${warn}. ${c.seconds.toFixed(2)} s, hit at ${c.contactMs.toFixed(0)} ms, peak ${c.truePeakDb.toFixed(1)} dBTP, loudest 400 ms ${c.momentary.toFixed(1)} LUFS. Layers: ${[...new Set(cur.layers.map(l => l.name))].join(', ')}.`;
}
$('#play').onclick = go; $('#take').onclick = () => { P.seed++; stale = true; go(); };
act('#save', async () => { const r = await render(); await save(r.name + '.wav', wavOf(r), 'audio/wav'); });
act('#orig', async () => { const s = await load(key); play(D.matchPeak(s.ch, 0.85), s.sr); });
act('#base', async () => { const s = await load(key), r = D.processChain(s, PRESET); play(D.matchPeak(r.ch, 0.89), r.sr); });

/* ---------- styles and settings ---------- */
const GROUPS = ['Plain', 'Elements', 'States', 'Magic'];
$('#els').innerHTML = GROUPS.map(g => `<div role="group" aria-label="${g}"><span>${g}</span><div class="bar">${names.filter(k => ELEMENTS[k].group === g).map(k => `<button class="btn small" type="button" data-e="${k}" aria-pressed="${k === P.element}">${I.ELEMENT_NAMES[k]}</button>`).join('')}</div></div>`).join('');
const SL = { power: ['Element', v => (v < 0.02 ? 'off' : v < 0.4 ? 'hint' : v > 0.85 ? 'full' : 'strong')], give: ['Guard is', v => (v < 0.3 ? 'hard' : v > 0.6 ? 'soft' : 'between')], size: ['Size', v => (v < 0.3 ? 'small' : v > 0.7 ? 'huge' : 'medium')], tail: ['Tail', v => (v < 0.05 ? 'none' : v < 0.45 ? 'short' : 'long')], lead: ['Lead-in', v => (v <= 0.02 ? 'off' : 'on')], original: ['Original', v => Math.round(v * 100) + ' %'] };
$('#sliders').innerHTML = Object.entries(SL).map(([k, [n]]) => `<label>${n}<input type="range" id="${k}" min="0" max="100" value="${P[k] * 100}"><output id="${k}-o"></output></label>`).join('');
$('#chars').innerHTML = Object.entries(CHARACTERS).map(([k, c]) => `<button class="btn small" type="button" data-c="${k}" aria-pressed="${k === character}">${c.name}</button>`).join('');
const charNote = () => { $('#cnote').textContent = CHARACTERS[character].note; $('#compare').disabled = character === 'plain'; };
$('#chars').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; character = b.dataset.c; for (const q of $('#chars').querySelectorAll('button')) q.setAttribute('aria-pressed', q === b); stale = true; charNote(); clearSet(); go(); });
/** As made, then the chosen character, both at the quieter one's loudness: louder must not pass for better. */
act('#compare', async () => {
  const n = ++plays, r = await render(), s = await load(key), [a] = I.finish([await strikeAs('plain', s.cast, r.params)]), to = Math.min(a.checks.momentary, r.checks.momentary); if (n !== plays) return;
  const at = x => { const g = D.dbToLin(to - x.checks.momentary); return x.ch.map(c => c.map(v => v * g)); }; stop(); play(at(a), I.SR, 0, true); play(at(r), I.SR, a.checks.seconds + 0.45, true); toast(`First as made, then ${CHARACTERS[r.character].name}, at the same loudness.`);
});
const labels = () => { for (const k in SL) $(`#${k}-o`).textContent = SL[k][1](P[k]); $('#note').textContent = I.ELEMENT_NOTES[P.element]; $('#power').disabled = P.element === 'weapon'; };
for (const k in SL) { $('#' + k).addEventListener('input', e => { P[k] = e.target.value / 100; stale = true; labels(); if (k === 'give') drawPad(); }); $('#' + k).addEventListener('change', () => { clearSet(); go(); }); }
$('#els').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; P.element = b.dataset.e; for (const q of $('#els').querySelectorAll('button')) q.setAttribute('aria-pressed', q === b); stale = true; labels(); clearSet(); go(); });
$('#src').innerHTML = SOUNDS.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
const changeSound = () => { P.seed = 1; stale = true; clearSet(); dropFilm(); $('#fname').value = shortName(key); titleFor(); go(); };
$('#src').onchange = e => { key = e.target.value; changeSound(); };
async function openFile(f) {
  if (!f) return; try { toast(`Reading ${f.name}…`); await tick(); const s = await decode(await f.arrayBuffer()).catch(() => { throw new Error(`${f.name} could not be read as sound. Try a WAV file.`); }); if (!D.peak(s.ch)) throw new Error(`${f.name} is silent. Choose another sound.`); s.cast = I.cast(s.ch, s.sr); const k = 'own' + own.size; cache.set(k, s); own.set(k, f.name.replace(/\.[^.]+$/, '')); $('#src').add(new Option(f.name, k), 0); $('#src').value = key = k; toast(''); changeSound(); } catch (e) { fail(e); }
}
$('#file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; openFile(f); };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });

/* ---------- tabs ---------- */
const TABS = ['set', 'film', 'ctx', 'test'];
const tab = id => { stopFilm(); for (const t of TABS) { $('#tab-' + t).setAttribute('aria-selected', t === id); $('#pane-' + t).hidden = t !== id; } redraw(); };
for (const t of TABS) $('#tab-' + t).onclick = () => tab(t);

/* ---------- matched set ---------- */
const HINT = { Attack: 'no guard', Deflect: 'hard, strong guard', 'Heavy block': 'guard at its limit', Absorb: 'soft, strong guard', 'Guard break': 'force beats the guard' };
function drawSet() { $('#set').innerHTML = I.FAMILY.map((f, i) => `<button type="button" data-i="${i}" ${set ? '' : 'disabled'}><b>${f.label}</b><canvas></canvas><small>${HINT[f.label]}</small></button>`).join(''); if (set) [...$('#set').children].forEach((b, i) => wave(b.querySelector('canvas'), set[i])); }
function clearSet() { set = null; $('#setall').disabled = $('#setsave').disabled = $('#setsend').disabled = true; drawSet(); }
$('#set').addEventListener('click', e => { const b = e.target.closest('button'); if (b && set) play(set[b.dataset.i].ch, I.SR); });
act('#setgo', async b => {
  const sig = now(), k = key, ch = character, el = P.element, C = (await load(k)).cast, list = [];
  try {
    for (const { label, ...p } of I.familyParams({ ...P })) { b.textContent = `Working, ${list.length + 1} of ${I.FAMILY.length}…`; await tick(); const r = await strikeAs(ch, C, p); delete r.parts; list.push({ ...r, label }); }
    if (now() !== sig) { toast('The settings changed while the set was made. Make it again.', true); return; }
    set = I.finish(list); const base = `${slug(shortName(k))}_${el}${ch === 'plain' ? '' : '_' + ch}`; set.base = base; set.group = `${shortName(k)}, ${I.ELEMENT_NAMES[el]} set`; for (const s of set) s.name = `${base}_${slug(s.label)}`;
    drawSet(); $('#setall').disabled = $('#setsave').disabled = $('#setsend').disabled = false;
  } finally { b.textContent = 'Make the set'; }
});
$('#setall').onclick = () => { stop(); let t = 0; for (const s of set) { play(s.ch, I.SR, t, true); t += s.ch[0].length / I.SR + 0.35; } };
$('#setsave').onclick = () => { save(`${set.base}_set.zip`, D.zip(set.map(s => ({ name: s.name + '.wav', data: wavOf(s) }))), 'application/zip').catch(fail); };

/* ---------- send to SFX Workbench ---------- */
const bench = workbenchLink(toast), wav32 = ch => { const w = D.encodeWav(ch, I.SR, 32, true); return w instanceof ArrayBuffer ? w : w.buffer.slice(w.byteOffset, w.byteOffset + w.byteLength); };
for (const id of ['#send', '#setsend', '#withlayers']) $(id).hidden = !bench.url || !!artifact;
$('#send').onclick = async () => {
  try {
    if (stale || !cur) { await render(); toast('The sound was still being made. It is ready now: send again.'); return; }   // a window may only open inside the click
    const layers = $('#layers').checked ? cur.stems : [], files = [{ name: cur.name + '.wav', bytes: wav32(cur.ch), role: 'mix' }, ...layers.map(l => ({ name: `${cur.name}_${slug(l.name)}.wav`, bytes: wav32(l.ch), role: 'stem' }))];
    bench.send(files, 'Impactify', layers.length ? `the sound and its ${layers.length} layers` : 'the sound');
  } catch (e) { fail(e); }
};
$('#setsend').onclick = () => { try { bench.send(set.map(s => ({ name: s.name + '.wav', bytes: wav32(s.ch), role: 'mix' })), set.group, `the set of ${set.length}`); } catch (e) { fail(e); } };

/* ---------- film ---------- */
let film = null, filmT = null, filmRaf = 0, rec = null, rows = [];
$('#fidea').innerHTML = Object.entries(FILM_IDEAS).map(([k, v]) => `<option value="${k}">${v.title.replace(/^One can\. /, '').replace(/\.$/, '')}</option>`).join(''); $('#fformat').innerHTML = Object.entries(FORMATS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join(''); $('#fname').value = shortName(key);
/** "One can." suits the can; other sounds get their own name. */
function titleFor() { const t = FILM_IDEAS[$('#fidea').value].title; $('#ftitle').value = key === 'can' ? t : t.replace(/^One can/, 'One sound'); }
function drawRows() { const opt = (l, v) => l.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join(''); $('#frows').innerHTML = rows.map(([e, o], i) => `<div><span>Row ${i + 1}</span><select data-i="${i}" data-j="0" aria-label="Style of row ${i + 1}">${opt(names.map(k => [k, I.ELEMENT_NAMES[k]]), e)}</select><select data-i="${i}" data-j="1" aria-label="Outcome of row ${i + 1}">${opt(OUTCOMES.map(q => [q, q]), o)}</select><button class="btn small" type="button" data-x="${i}" aria-label="Remove row ${i + 1}"${rows.length < 2 ? ' disabled' : ''}>×</button></div>`).join(''); $('#fadd').disabled = rows.length >= 4; dropFilm(); }
const idea = () => { rows = FILM_IDEAS[$('#fidea').value].rows.map(r => [...r]); titleFor(); drawRows(); preview(); };
$('#fidea').onchange = idea; $('#fadd').onclick = () => { rows.push([pick(STYLES), pick(OUTCOMES)]); drawRows(); };
$('#frows').addEventListener('change', e => { rows[e.target.dataset.i][e.target.dataset.j] = e.target.value; dropFilm(); preview(); }); $('#frows').addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) { rows.splice(+b.dataset.x, 1); drawRows(); } });
for (const i of ['#ftitle', '#fname']) $(i).addEventListener('input', () => { if (film) { film.title = $('#ftitle').value; film.sourceName = $('#fname').value; preview(); } }); $('#fformat').onchange = () => preview();
const canvas = () => { const c = $('#film'), f = FORMATS[$('#fformat').value]; if (c.width !== f.w || c.height !== f.h) { c.width = f.w; c.height = f.h; } return c; };
function preview(t = 0) { if ($('#pane-film').hidden) return; const c = canvas(), g = c.getContext('2d'); if (film) drawFilm(g, c.width, c.height, t, film, filmT); else { g.fillStyle = '#101317'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#9aa5b2'; g.font = `500 40px ${css('--f-body')}`; g.textAlign = 'center'; g.fillText('Press Play film to render it', c.width / 2, c.height / 2); } }
async function buildFilm() { if (film) return; $('#fstat').textContent = 'Rendering the sounds…'; await tick(); const s = await load(key); film = makeFilm({ title: $('#ftitle').value, sourceName: $('#fname').value, source: { ch: s.ch, sr: s.sr }, cast: s.cast, rows, base: { seed: P.seed } }); filmT = timeline(film); film.audio = filmAudio(film, filmT); $('#fstat').textContent = `${filmT.end.toFixed(1)} s.`; }
/** The film's content changed: stop it and render again when it is next played. */
function dropFilm() { if (filmRaf) stopFilm(); film = null; }
function stopFilm() { cancelAnimationFrame(filmRaf); stop(); if (rec && rec.state !== 'inactive') { rec.cancelled = true; rec.stop(); } $('#fplay').textContent = 'Play film'; filmRaf = 0; }
function runFilm(to, done) { const F = film, T = filmT, s = play(film.audio, I.SR, 0.1, false, to), c = canvas(), g = c.getContext('2d'); $('#fplay').textContent = 'Stop'; const f = () => { const t = ac.currentTime - s.at - (to ? 0 : ac.outputLatency || 0); drawFilm(g, c.width, c.height, D.clamp(t, 0, T.end), F, T); if (t < T.end + 0.05) filmRaf = requestAnimationFrame(f); else { filmRaf = 0; $('#fplay').textContent = 'Play film'; if (done) done(); } }; f(); }
act('#fplay', async () => { if (filmRaf) { stopFilm(); return; } audio(); await buildFilm(); runFilm(); });
act('#frec', async b => {
  if (!window.MediaRecorder || !$('#film').captureStream) throw new Error('This browser cannot record video. Use a current Chrome, Edge, Firefox or Safari.');
  const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) throw new Error('This browser has no video format to record in.');
  stopFilm(); audio(); await buildFilm(); preview(0); const out = ac.createMediaStreamDestination(), st = canvas().captureStream(30); for (const t of out.stream.getAudioTracks()) st.addTrack(t);
  const parts = []; rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 256e3 }); const r = rec; r.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; const ended = new Promise(res => { r.onstop = res; }); b.classList.add('is-rec'); b.textContent = 'Recording…'; $('#fstat').textContent = `Recording in real time, ${filmT.end.toFixed(0)} s. Keep this tab in front.`;
  try { r.start(500); await new Promise(res => { r.addEventListener('stop', res); runFilm(out, res); }); if (r.state !== 'inactive') r.stop(); await ended; } finally { b.classList.remove('is-rec'); b.textContent = 'Record video'; rec = null; }
  if (r.cancelled) { $('#fstat').textContent = 'Recording stopped, nothing saved.'; return; }
  const h264 = /avc1/.test(type + r.mimeType), mp4 = type.startsWith('video/mp4'), blob = new Blob(parts, { type: type.split(';')[0] }), name = `impactify_${slug($('#ftitle').value)}_${$('#fformat').value.replace(':', 'x')}.${mp4 ? 'mp4' : 'webm'}`; await save(name, artifact ? new Uint8Array(await blob.arrayBuffer()) : blob, blob.type); $('#fstat').textContent = h264 && /mp4a/.test(type + r.mimeType) ? `Saved ${name}.` : h264 ? `Saved ${name}. The picture is H.264, but this browser records the sound as Opus: if a service drops the sound, convert it to AAC.` : `Saved ${name}. This browser cannot record H.264, which Instagram expects: convert the file, or record in Chrome, Edge or Safari on a computer that supports it.`;
});

/* ---------- listening test ---------- */
const anySource = () => pick([...SOUNDS.map(s => s.id), ...own.keys()]);
const one = async (k, label, element) => { const s = await load(k); await tick(); return I.finish([I.strike(s.cast, { ...guardFor(label, 0.8), size: 0.4 + Math.random() * 0.4, tail: 0.4, lead: 0.5, original: 0.25, power: 0.8, element, seed: 1 + Math.floor(Math.random() * 60) })])[0]; };
let q = null; const score = { o: { n: 0, ok: 0, by: {} }, e: { n: 0, ok: 0, by: {} } }, mode = () => $('#tmode').value;
const options = () => { $('#guess').innerHTML = (mode() === 'o' ? OUTCOMES : STYLES.map(k => I.ELEMENT_NAMES[k])).map(t => `<button class="btn" type="button" disabled>${t}</button>`).join(''); };
const tallyText = s => `Score ${s.ok} of ${s.n}. ${Object.entries(s.by).map(([n, v]) => `${n} ${v[0]}/${v[1]}`).join(', ')}.`;
$('#tmode').onchange = () => { q = null; options(); $('#tagain').disabled = true; const s = score[mode()]; $('#tally').textContent = s.n ? tallyText(s) : 'No answers yet.'; };
act('#tgo', async () => { const o = mode() === 'o', el = o ? 'weapon' : pick(STYLES), lab = o ? pick(OUTCOMES) : 'Attack', r = await one(anySource(), lab, el); q = { r, label: o ? lab : I.ELEMENT_NAMES[el], m: mode() }; play(r.ch, I.SR); for (const b of $('#guess').children) b.disabled = false; $('#tagain').disabled = false; $('#tally').textContent = 'What was that?'; });
$('#tagain').onclick = () => q && play(q.r.ch, I.SR);
$('#guess').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !q || b.disabled) return; const ok = b.textContent === q.label, s = score[q.m]; s.n++; if (ok) s.ok++; const v = s.by[q.label] ??= [0, 0]; v[1]++; if (ok) v[0]++; for (const x of $('#guess').children) x.disabled = true; $('#tally').textContent = `${ok ? 'Yes' : 'No'}, it was ${q.label}. ${tallyText(s)}`; });

/* ---------- in context ---------- */
for (const k of names) $('#cel').add(new Option('Only ' + I.ELEMENT_NAMES[k], k));
let ctx = null, ctxRaf = 0, bg = null; const trials = [];
function scene(t) { const v = fit($('#scene')); if (v) drawScene(v.g, 0, 0, v.W, v.H, { el: ctx ? ctx.el : 'fire', outcome: ctx ? ctx.show : 'Deflect', t, ink: css('--wave'), mark: [css('--accent'), css('--well')] }); }
async function runScene() {
  cancelAnimationFrame(ctxRaf); const c = ctx.r.contact / I.SR, when = Math.max(0.5, c) - c + (ctx.bg ? 0.5 : 0.1), s = play(ctx.r.ch, I.SR, when);
  if (ctx.bg) { bg ??= await decode(await soundFile('background')); const g = Math.pow(10, -13 / 20), n = Math.min(bg.ch[0].length, Math.round(bg.sr * (when + ctx.r.ch[0].length / I.SR + 0.6))), off = Math.floor(Math.random() * (bg.ch[0].length - n)); play([bg.ch[0].slice(off, off + n).map((v, i) => v * g * Math.min(1, i / 9000, (n - i) / 9000))], bg.sr, 0, true); }
  const t0 = s.at + c; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { scene(-0.2); setTimeout(() => scene(0.14), Math.max(0, (t0 - ac.currentTime) * 1000)); return; }
  const f = () => { const t = ac.currentTime - (ac.outputLatency || 0) - t0; scene(Math.min(t, 2.2)); if (t < 2.2) ctxRaf = requestAnimationFrame(f); }; f();
}
act('#cgo', async () => { const el = $('#cel').value || pick(names), showO = pick(OUTCOMES), swapped = Math.random() < 0.5, heard = swapped ? pick(OUTCOMES.filter(o => o !== showO)) : showO, src = anySource(), r = await one(src, heard, el); ctx = { r, el, show: showO, heard, swapped, src, bg: $('#cbg').checked }; await runScene(); for (const b of $('#fit').querySelectorAll('[data-f]')) b.disabled = false; $('#cagain').disabled = false; $('#ctally').textContent = 'Does the sound fit what happened?'; });
$('#cagain').onclick = () => { if (ctx) { ctx.bg = $('#cbg').checked; runScene().catch(fail); } };
$('#fit').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b || b.disabled || !ctx) return; trials.push({ ...ctx, r: null, v: +b.dataset.f }); for (const x of $('#fit').querySelectorAll('[data-f]')) x.disabled = true; const m = w => { const t = trials.filter(z => z.swapped === w), k = t.reduce((s, z) => s + z.v, 0); return t.length ? `${+k.toFixed(1)} of ${t.length}` : 'none yet'; }; $('#ctally').textContent = `${ctx.swapped ? `Swapped: you saw ${ctx.show} and heard ${ctx.heard}` : `The right sound: ${ctx.show}`}, ${I.ELEMENT_NAMES[ctx.el]}.\nFits with the right sound: ${m(false)}. Fits when swapped: ${m(true)}.`; $('#ccopy').hidden = false; });
$('#ccopy').onclick = async () => { const t = ['saw\theard\tstyle\tsound\tbackground\tfit', ...trials.map(z => [z.show, z.heard, I.ELEMENT_NAMES[z.el], shortName(z.src), z.bg ? 'yes' : 'no', { 1: 'fits', 0.5: 'nearly', 0: 'does not fit' }[z.v]].join('\t'))].join('\n'); try { await navigator.clipboard.writeText(t); toast('Results copied.'); } catch { $('#ctally').textContent = t; } };

/* ---------- start ---------- */
function redraw() { drawPad(); if (cur) show(); if (!$('#pane-set').hidden) drawSet(); if (!$('#pane-ctx').hidden && !ctx) scene(-0.16); if (!filmRaf) preview(); }
$('#lab').innerHTML = `<svg viewBox="0 0 ${LOGO.w} ${LOGO.h}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${LOGO.d}"/></svg>`; $('#ver').textContent = VERSION;
$('#phver').textContent = PLAYHEAD_VERSION;
options(); labels(); charNote(); clearSet(); idea();
new ResizeObserver(redraw).observe(document.body); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw); new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); if (document.fonts) document.fonts.ready.then(redraw);
render().catch(fail);
