/**
 * Photographs every page of a built site from top to bottom, one window height at a time, on a clock of its own.
 * Time only goes on when this script says so, and chance is the same every time. So two builds that look the same give the same pictures, although everything on the pages moves.
 *
 *   node qa/shots.mjs laptop-before dist                                   every page at 1920x950, 1536x730 and 1366x650
 *   node qa/shots.mjs mobile-before dist --size 360x740,390x844,430x932    phones: touch, two pixels for each pixel of the page
 *   node qa/shots.mjs mobile-after dist --pages home,agents --sheet           only these, and all pictures of a page next to each other in one file
 *
 * Writes qa/<name>/<size>/<page>/NN.jpg. `node qa/same.mjs laptop-before laptop-after` compares two of these folders.
 * Needs Playwright: npm i --no-save playwright. Or set PLAYWRIGHT_FROM to a folder that has it.
 */
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { pagesOf, serve } from './serve.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ? join(resolve(process.env.PLAYWRIGHT_FROM), 'x.js') : import.meta.url)('playwright');
const args = process.argv.slice(2), take = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1]; }, flag = (name) => { const i = args.indexOf(name); return i >= 0 && !!args.splice(i, 1); };
const sizes = (take('--size') ?? '1920x950,1536x730,1366x650').split(','), only = take('--pages')?.split(',').map((p) => (p === 'home' ? '/' : `/${p.replace(/^\/|\/$/g, '')}`)), hands = Number(take('--hands') ?? 4), step = Number(take('--step') ?? 1), sheet = flag('--sheet'), [name = 'laptop-before', root = 'dist'] = args;
const out = join(import.meta.dirname, name), server = await serve(root), slug = (p) => p.replace(/^\/|\/$/g, '').replaceAll('/', '--') || 'home';
const pages = [...pagesOf(root), '/nothing-here'].filter((p) => !only || only.includes(p)), jobs = sizes.flatMap((size) => pages.map((path) => ({ size, path }))), problems = [];

/** Runs before anything on the page: the clock stands still until it is moved, and chance repeats itself. */
function clock() {
  let now = 1000, seed = 7, id = 0, waiting = new Map();
  const real = requestAnimationFrame.bind(window), start = 1790000000000;
  performance.now = () => now;
  Date.now = () => start + now;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  window.requestAnimationFrame = (f) => { waiting.set(++id, f); return id; };
  window.cancelAnimationFrame = (i) => { waiting.delete(i); };
  const frame = (ms) => { now += ms; const list = [...waiting.values()]; waiting.clear(); for (const f of list) f(now); };
  window.__frames = async (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { frame(ms); if (i % 12 === 11) await new Promise((r) => real(r)); } };
  // While a page loads, everything runs but no time passes. Only the loader of the first page needs time.
  window.__loading = true;
  const go = () => { if (!window.__loading) return; frame(document.documentElement.classList.contains('loading') ? 1000 / 60 : 0); real(go); };
  real(go);
  try { localStorage.setItem('auraliss-sound', 'off'); } catch {}
}

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function photograph({ size, path }) {
  const [width, height] = size.split('x').map(Number), touch = Math.min(width, height) < 600 || width < 1024, folder = join(out, size, slug(path));
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: touch ? 2 : 1, isMobile: touch, hasTouch: touch, reducedMotion: 'no-preference' }), page = await context.newPage();
  const note = (text) => { if (!(path === '/nothing-here' && text.includes('404'))) problems.push(`${size} ${path} ${text}`); };
  page.on('pageerror', (e) => note(e.message));
  page.on('console', (m) => { if (m.type() === 'error') note(m.text().slice(0, 200)); });
  await page.addInitScript(clock);
  await page.goto(`${server.url}${path === '/' ? '/' : `${path}/`}?stage`);
  const wants = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-actor]')].map((e) => e.dataset.actor))]);
  await page.waitForFunction((names) => { const r = document.documentElement.classList, s = window.__stage?.(); return r.contains('stage-on') && !r.contains('loading') && s && (s.waiting ? s.waiting().length === 0 : names.every((n) => s.actors.has(n))); }, wants, { timeout: 60000 }).catch(() => note('not ready'));
  await page.waitForTimeout(500);
  await page.evaluate(async () => { window.__loading = false; await new Promise((r) => setTimeout(r, 60)); const s = window.__stage(); s.hold(true); await window.__frames(2); s.hold(false); await window.__frames(200); });
  const tall = await page.evaluate(() => document.documentElement.scrollHeight), most = Math.max(0, tall - height), stops = [];
  for (let y = 0; y < most; y += height * step) stops.push(Math.round(y));
  stops.push(most);
  const files = [];
  for (const [i, y] of stops.entries()) {
    await page.evaluate(async (y) => {
      const from = scrollY, n = Math.max(1, Math.ceil(Math.abs(y - from) / (innerHeight * 0.2)));
      for (let k = 1; k <= n; k++) { scrollTo({ top: from + ((y - from) * k) / n, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 34)); await window.__frames(6); }
      await new Promise((r) => setTimeout(r, 50));
      // A phone asks for the characters only when they are near.
      const s = window.__stage();
      for (let i = 0; i < 200 && s.waiting?.().length; i++) { await window.__frames(1); await new Promise((r) => setTimeout(r, 25)); }
      await window.__frames(100);
    }, y);
    const file = join(folder, `${String(i).padStart(2, '0')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 88, animations: 'disabled' });
    files.push(file);
  }
  await context.close();
  if (sheet) {
    const w = Math.min(width, touch ? 390 : 640), h = Math.round((height / width) * w), across = touch ? (width > height ? 3 : 6) : 3, pictures = await Promise.all(files.map((f) => sharp(f).resize(w, h).toBuffer()));
    for (let s = 0, k = 0; s < pictures.length; s += across * 2, k++) {
      const part = pictures.slice(s, s + across * 2);
      await sharp({ create: { width: across * (w + 8), height: Math.ceil(part.length / across) * (h + 8), channels: 3, background: '#e0f' } }).composite(part.map((input, i) => ({ input, left: (i % across) * (w + 8), top: Math.floor(i / across) * (h + 8) }))).jpeg({ quality: 82 }).toFile(join(out, size, `${slug(path)}-sheet-${k}.jpg`));
    }
  }
  console.log(`${size} ${path} ${stops.length} pictures, page ${(tall / height).toFixed(1)} windows`);
}
await Promise.all(Array.from({ length: hands }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await photograph(job).catch((e) => problems.push(`${job.size} ${job.path} ${e.message.split('\n')[0]}`)); }));
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'No errors on any page.');
await browser.close();
server.close();
