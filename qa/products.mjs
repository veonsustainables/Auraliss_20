/**
 * Tests that all six products stand on the Products page the whole way through their scene, in full view and with nothing over them:
 * with the scripts, when the animation script fails, without any script, and with reduced motion. At three sizes.
 *   npm run build && node qa/products.mjs
 */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { serve } from './serve.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ? join(resolve(process.env.PLAYWRIGHT_FROM), 'x.js') : import.meta.url)('playwright');
const server = await serve(process.argv[2] ?? 'dist'), browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] }), failed = [], NAMES = ['Ayam', 'Zyren', 'Nimolink', 'Eidos', 'Guardian', 'Auraflow'];
let checks = 0;
const ways = [['with the scripts', {}], ['when the scripts fail', { broken: true }], ['without scripts', { javaScriptEnabled: false }], ['with reduced motion', { reducedMotion: 'reduce' }]];
const jobs = ways.flatMap(([name, options]) => [[1440, 900], [1024, 768], [390, 844]].map((size) => ({ name, options, size })));
await Promise.all(Array.from({ length: 4 }, async () => {
  while (jobs.length) {
    const { name, options: { broken, ...options }, size: [width, height] } = jobs.shift(), context = await browser.newContext({ viewport: { width, height }, ...options }), page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('auraliss-sound', 'off'));
    // The class that says "scripts run" is set in the page itself. Everything after it does not arrive.
    if (broken) await page.route('**/*.js', (route) => route.abort());
    await page.goto(`${server.url}/products`);
    await page.waitForTimeout(options.javaScriptEnabled === false ? 500 : broken ? 6000 : 3500);
    const cdp = await context.newCDPSession(page), run = async (text) => (await cdp.send('Runtime.evaluate', { expression: text, returnByValue: true, awaitPromise: true })).result.value;
    const [top, tall] = await run(`(() => { const r = document.querySelector('.arrivals').getBoundingClientRect(); return [r.top + scrollY, r.height]; })()`);
    // On a phone nothing holds still, so the list passes by: every name is visible all the time, and each of them is once in full view with nothing over it.
    const passes = width < 1024, had = new Set();
    for (let i = 0; i <= 10; i++) {
      const y = Math.round(top + Math.max(0, tall - height) * (i / 10));
      await run(`scrollTo({ top: ${y}, behavior: 'instant' })`);
      await page.waitForTimeout(options.javaScriptEnabled === false ? 60 : 160);
      const seen = await run(`(() => { const list = [...document.querySelectorAll('.arrivals .plates a')]; return list.map((a) => { const r = a.getBoundingClientRect(); let o = 1; for (let e = a; e; e = e.parentElement) { const c = getComputedStyle(e); o *= Number(c.opacity); if (c.visibility !== 'visible' || c.display === 'none') o = 0; } const on = document.elementFromPoint(r.left + r.width / 2, Math.min(innerHeight - 2, Math.max(2, r.top + r.height / 2))); return { name: a.querySelector('.name').textContent, o, inside: r.left >= -1 && r.right <= innerWidth + 1 && r.top < innerHeight && r.bottom > 0 && r.width > 60, top: !!on && a.contains(on) }; }); })()`);
      checks++;
      if (passes) seen.filter((s) => s.inside && s.top).forEach((s) => had.add(s.name));
      const bad = NAMES.filter((n) => { const s = seen.find((x) => x.name === n); if (passes) return !s || s.o < 0.98 || (i === 10 && !had.has(n)); return !s || s.o < 0.98 || !s.inside || (tall > height * 1.2 && !s.top); });
      if (bad.length) failed.push(`${name}, ${width} x ${height}, ${i * 10} %: ${bad.join(', ')}`);
    }
    await context.close();
  }
}));
await browser.close();
server.close();
console.log(`Six products: ${checks} checks, ${failed.length} failed`);
if (failed.length) { console.log(failed.slice(0, 30).map((f) => '  ' + f).join('\n')); process.exitCode = 1; }
