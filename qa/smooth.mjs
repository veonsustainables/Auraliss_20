/**
 * How smooth is one section while it is scrolled? Scrolls through it like a finger or a wheel, with the processor slowed down, and says where the time goes.
 *
 *   node qa/smooth.mjs dist                                                    "It tells you, and then it is your turn", on a phone and on a laptop, processor 4 times slower
 *   node qa/smooth.mjs dist --page home --section .work --size 390x844 --slow 6
 *   node qa/smooth.mjs dist --without canvas                                   the same without one thing, to find out what costs the time: canvas, filter, shadow, rings, charts
 *
 * fps      pictures the page really made a second. 60 is the most here
 * late     share of the pictures that came more than 25 ms after the one before
 * worst    the longest wait between two pictures
 * The other numbers are milliseconds of work for each picture: scripts, styles and layout, painting, and the graphics card.
 */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { serve } from './serve.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ? join(resolve(process.env.PLAYWRIGHT_FROM), 'x.js') : import.meta.url)('playwright');
const args = process.argv.slice(2), take = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const pageName = take('--page') ?? 'services/automation', section = take('--section') ?? 'section.alert', sizes = (take('--size') ?? '390x844,1366x650').split(','), slow = Number(take('--slow') ?? 4), rounds = Number(take('--rounds') ?? 2), without = (take('--without') ?? '').split(',').filter(Boolean), root = args[0] ?? 'dist';
const OFF = {
  canvas: '.stage canvas { display: none !important }', filter: `${section} * { filter: none !important; backdrop-filter: none !important } .header::before { backdrop-filter: none !important }`,
  shadow: `${section} *, ${section} *::before, ${section} *::after { box-shadow: none !important }`, rings: `${section} .ping { display: none !important }`, charts: `${section} .device svg { display: none !important }`,
};
const server = await serve(root), browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

for (const size of sizes) {
  const [width, height] = size.split('x').map(Number), phone = width < 1024 || height < 500, context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 3 : 1, isMobile: phone, hasTouch: phone }), page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.addInitScript(() => { try { localStorage.setItem('auraliss-sound', 'off'); } catch {} });
  await page.goto(`${server.url}/${pageName === 'home' ? '' : `${pageName}/`}?stage`);
  await page.waitForFunction(() => { const r = document.documentElement.classList; return r.contains('stage-on') && !r.contains('loading'); }, null, { timeout: 60000 });
  if (without.length) await page.addStyleTag({ content: without.map((w) => OFF[w]).join('\n') });
  // The way: from the moment the section comes in until it has left.
  await page.waitForTimeout(1500);
  const way = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); const most = document.documentElement.scrollHeight - innerHeight, from = Math.max(0, Math.round(r.top + scrollY - innerHeight * 0.9)); return { from, far: Math.min(Math.round(r.height + innerHeight * 0.8), most - from) }; }, section);
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), way.from);
  await page.waitForTimeout(2000);
  const off = await page.evaluate((y) => Math.abs(scrollY - y), way.from);
  if (off > 5) throw new Error(`The page is ${off} px away from the section`);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  await page.waitForTimeout(600);
  const events = [], done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'blink.user_timing'] } });
  await page.evaluate(() => { const t = (window.__times = []); let on = true; window.__stop = () => { on = false; }; const f = (n) => { t.push(n); if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  for (let i = 0; i < rounds; i++) for (const dir of [-1, 1]) await cdp.send('Input.synthesizeScrollGesture', { x: width / 2, y: height / 2, yDistance: dir * way.far, speed: phone ? 900 : 700, gestureSourceType: phone ? 'touch' : 'mouse', preventFling: true });
  const times = await page.evaluate(() => { window.__stop(); return window.__times; });
  await cdp.send('Tracing.end');
  await done;
  const gaps = times.slice(1).map((t, i) => t - times[i]), n = gaps.length, total = gaps.reduce((a, b) => a + b, 0), sorted = [...gaps].sort((a, b) => b - a);
  // Only what the page itself spends: events inside each other are counted once, by what is left of each.
  const spent = {}, kinds = { script: /^(FunctionCall|FireAnimationFrame|EvaluateScript|EventDispatch|RunMicrotasks|TimerFire|v8\.|MinorGC|MajorGC|V8\.)/, layout: /^(Layout|UpdateLayoutTree|ScheduleStyleRecalculation|HitTest|IntersectionObserverController::computeIntersections)$/, paint: /^(Paint|PrePaint|Layerize|Commit|UpdateLayer|CompositeLayers|PaintImage)$/ }, threads = new Map();
  for (const e of events) if (e.ph === 'X' && e.dur) { const key = `${e.pid}:${e.tid}`; if (!threads.has(key)) threads.set(key, []); threads.get(key).push(e); }
  const main = [...threads.values()].sort((a, b) => b.filter((e) => e.name === 'FireAnimationFrame').length - a.filter((e) => e.name === 'FireAnimationFrame').length)[0] ?? [];
  main.sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  const stack = [];
  for (const e of main) { while (stack.length && stack.at(-1).ts + stack.at(-1).dur <= e.ts) stack.pop(); const kind = Object.keys(kinds).find((k) => kinds[k].test(e.name)); if (stack.length && kind) { const up = stack.findLast((s) => s.kind); if (up) spent[up.kind] -= e.dur; } if (kind) spent[kind] = (spent[kind] ?? 0) + e.dur; stack.push({ ts: e.ts, dur: e.dur, kind }); }
  const gpu = events.filter((e) => e.name === 'GPUTask' && e.dur).reduce((a, e) => a + e.dur, 0), raster = events.filter((e) => e.name === 'RasterTask' && e.dur).reduce((a, e) => a + e.dur, 0), layouts = events.filter((e) => e.name === 'Layout').length, ms = (v) => ((v ?? 0) / 1000 / n).toFixed(1).padStart(5);
  const { ratio } = await page.evaluate(() => window.__stage?.()?.inspect() ?? {});
  console.log(`${size}${without.length ? ` without ${without.join(', ')}` : ''}, processor ${slow}x slower: ${((n / total) * 1000).toFixed(1)} fps, late ${((gaps.filter((g) => g > 25).length / n) * 100).toFixed(0)} %, worst ${sorted[0]?.toFixed(0)} ms, slowest 5 % ${sorted[Math.floor(n * 0.05)]?.toFixed(0)} ms | scripts${ms(spent.script)} layout${ms(spent.layout)} (${(layouts / n).toFixed(1)} a picture) painting${ms(spent.paint)} raster${ms(raster)} graphics card${ms(gpu)} ms | canvas ratio ${ratio?.toFixed(2)}`);
  await context.close();
}
await browser.close();
server.close();
