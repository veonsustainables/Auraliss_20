/**
 * Walks through the site by clicking, as a visitor does, without a reload. On each page the characters stand exactly as after a fresh load,
 * the menus open, no character is left over on pages that have none, and nothing is reported in the console. Then the window changes its size, and the same holds.
 *   npm run build && node qa/visit.mjs
 */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { serve } from './serve.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ? join(resolve(process.env.PLAYWRIGHT_FROM), 'x.js') : import.meta.url)('playwright');
const server = await serve(process.argv[2] ?? 'dist'), browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] }), failed = [], loud = [];
let checks = 0;
const say = (ok, text) => { checks++; if (!ok) failed.push(text); };
const open = async () => { const p = await browser.newPage({ viewport: { width: 1440, height: 900 } }); await p.addInitScript(() => localStorage.setItem('auraliss-sound', 'off')); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && loud.push(m.text().slice(0, 160))); p.on('pageerror', (e) => loud.push(e.message.slice(0, 160))); return p; };
const ready = (p) => p.waitForFunction(() => window.__stage?.()?.actors && !document.documentElement.classList.contains('loading') && [...document.querySelectorAll('[data-actor="ayam"], [data-actor="zyren"]')].filter((m) => m.getClientRects().length).every((m) => window.__stage().actors.has(m.dataset.actor)), null, { timeout: 40000 });
/** Where both characters are, at seven places of the page. */
const poses = (p) => p.evaluate(async () => {
  const out = [], most = document.documentElement.scrollHeight - innerHeight;
  for (let i = 0; i < 7; i++) {
    scrollTo({ top: Math.round((most * i) / 6), behavior: 'instant' });
    // They come over at their own pace, and Zyren's walk is the longest way.
    await new Promise((d) => setTimeout(d, 1500));
    out.push(['ayam', 'zyren'].map((n) => { const a = window.__stage().actors.get(n); return a?.visible ? `${n} ${a.shown.moment.does} ${a.shown.far.toFixed(2)} ${a.spot.x.toFixed(0)} ${a.floor.toFixed(0)} ${a.scale.toFixed(1)}` : `${n} -`; }).join(' | '));
  }
  return out;
});
const near = (t, u) => { const [a, b] = [t, u].map((v) => v.split(/[ |]+/)); return a.length === b.length && a.every((v, i) => v === b[i] || Math.abs(Number(v) - Number(b[i])) <= (v.includes('.') ? 0.1 : 2)); };
const same = async (p, fresh, name) => { const [a, b] = await Promise.all([poses(p), poses(fresh)]); a.forEach((t, i) => say(near(t, b[i]), `${name}, place ${i + 1}: "${t}" instead of "${b[i]}"`)); };
const menu = async (p, name) => { for (const label of ['Services', 'Products']) { const link = p.locator('[data-header] .item > .link, [data-header] .item .link', { hasText: label }).first(); await p.mouse.move(700, 700); await p.waitForTimeout(350); await link.hover(); await p.waitForTimeout(450); say(await p.evaluate((l) => { const i = [...document.querySelectorAll('[data-header] .item')].find((x) => x.querySelector('.link').textContent.trim() === l); return getComputedStyle(i.querySelector('.submenu')).visibility === 'visible'; }, label), `${name}: ${label} does not open`); } await p.mouse.move(700, 700); await p.waitForTimeout(300); };

const page = await open(), fresh = await open(), WAY = ['/products', '/products/guardian', '/agents', '/services/automation', '/products/zyren', '/research', '/products/ayam', '/'];
await page.goto(`${server.url}/?stage`);
await ready(page);
await page.evaluate(() => { window.stayed = true; });
for (const path of WAY) {
  // The link in the footer or the menu, wherever the visitor is.
  await page.evaluate((path) => [...document.querySelectorAll('a[href]')].find((a) => new URL(a.href).pathname.replace(/\/$/, '') === path.replace(/\/$/, '')).click(), path);
  await page.waitForFunction((path) => location.pathname.replace(/\/$/, '') === path.replace(/\/$/, ''), path);
  await page.waitForTimeout(1300);
  await ready(page);
  await fresh.goto(`${server.url}${path}?stage`);
  await ready(fresh);
  await fresh.waitForTimeout(500);
  say(await page.evaluate(() => window.stayed === true), `${path}: the page was loaded again`);
  await same(page, fresh, `${path} by a click`);
  await menu(page, path);
}
for (const [width, height] of [[1024, 768], [1920, 1080]]) {
  await page.setViewportSize({ width, height });
  await fresh.setViewportSize({ width, height });
  await fresh.reload();
  await ready(fresh);
  await page.waitForTimeout(900);
  await same(page, fresh, `Home after a change to ${width} x ${height}`);
  await menu(page, `Home at ${width} x ${height}`);
}
say(!loud.length, `console: ${[...new Set(loud)].slice(0, 4).join(' | ')}`);
await browser.close();
server.close();
console.log(`Walk through the site: ${checks} checks, ${failed.length} failed`);
if (failed.length) { console.log(failed.slice(0, 30).map((f) => '  ' + f).join('\n')); process.exitCode = 1; }
