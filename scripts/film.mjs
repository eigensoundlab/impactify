// SPDX-License-Identifier: Apache-2.0
// Renders a film frame by frame to an H.264 MP4 with AAC sound, ready for Instagram, Shorts and TikTok.
// Needs ffmpeg on the PATH and Playwright's Chromium, which is not a dependency of this project:
//   npm i --no-save playwright && npx playwright install chromium
// Usage: npm run film -- <idea> <sound> [4:5|9:16] [title]      e.g. npm run film -- elements can 9:16
// Ideas are in FILM_IDEAS (src/video/film.js), sounds in src/sounds.js. Writes dist/films/.
import { spawn } from 'node:child_process';
import { mkdir, rename, writeFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [idea = 'elements', sound = 'can', format = '4:5', title = ''] = process.argv.slice(2), root = join(dirname(fileURLToPath(import.meta.url)), '..'), FPS = 30, port = 8123;
const { chromium } = await import('playwright').catch(() => { console.error('Playwright is missing. Run: npm i --no-save playwright && npx playwright install chromium'); process.exit(1); });
const server = spawn(process.execPath, [join(root, 'scripts/serve.mjs')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
const out = join(root, 'dist/films'), name = `impactify_${idea}_${sound}_${format.replace(':', 'x')}`, part = join(out, name + '.part.mp4'), wav = join(out, name + '.wav');
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
try {
  const page = await browser.newPage();
  for (let i = 0; ; i++) { try { await page.goto(`http://localhost:${port}/film.html`); break; } catch (e) { if (i > 20) throw e; await new Promise(r => setTimeout(r, 150)); } }
  await page.waitForFunction(() => window.film);
  const { end } = await page.evaluate(a => window.film.open(...a), [idea, sound, title]); await page.evaluate(f => window.film.size(f), format);
  const sfx = await page.evaluate(() => window.film.wav()); await writeFile(wav, Buffer.from(sfx.data, 'base64'));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-i', wav, '-map', '0:v', '-map', '1:a', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest', part], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('exit', c => (c ? rej(new Error(`ffmpeg stopped with code ${c}.`)) : res())));
  const n = Math.ceil(end * FPS);
  for (let i = 0; i < n; i++) { const b = Buffer.from(await page.evaluate(t => window.film.frame(t), i / FPS), 'base64'); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await done; await rename(part, join(out, name + '.mp4')); await rm(wav);
  console.log(`${join(out, name + '.mp4')}  ${end.toFixed(1)} s, ${n} frames, ${sfx.lufs.toFixed(1)} LUFS`);
} finally { await browser.close(); server.kill(); }
