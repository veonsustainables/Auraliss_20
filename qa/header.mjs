/**
 * Tests the header on every page: it is there and can be clicked at every scroll position, and Products and Services open by hover, by keyboard and by tap,
 * at the top, in the middle and at the bottom of the page, with all six products and three services.
 *
 *   npm run build && node qa/header.mjs              mouse and keyboard, 1440 x 900
 *   node qa/header.mjs dist touch                    a tablet, 1180 x 820
 * The menu of a phone has its own test: qa/menu.mjs
 * Names after that limit the pages: node qa/header.mjs dist touch blog/ agents
 */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pagesOf, serve } from './serve.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ? join(resolve(process.env.PLAYWRIGHT_FROM), 'x.js') : import.meta.url)('playwright');
const [, , root = 'dist', kind = 'mouse', ...only] = process.argv, [width, height] = { mouse: [1440, 900], touch: [1180, 820] }[kind], NEED = { Services: 3, Products: 6 };
const server = await serve(root), browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });
const queue = pagesOf(root).filter((p) => !only.length || only.some((o) => p.includes(o))), pages = queue.length, failed = [];
let checks = 0;
const say = (ok, text) => { checks++; if (!ok) failed.push(text); };

/** How many links of a submenu are open and really on top. */
const links = (page, label) => page.evaluate((label) => {
  const item = [...document.querySelectorAll('[data-header] .item')].find((i) => i.querySelector('.link').textContent.trim() === label), list = item.querySelector('.submenu'), style = getComputedStyle(list);
  if (style.visibility !== 'visible' || Number(style.opacity) < 0.97) return 0;
  return [...list.querySelectorAll('a')].filter((a) => { const r = a.getBoundingClientRect(), on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return on && a.contains(on); }).length;
}, label);
/** Four pages share one graphics card here. While one of them starts, the others stand still for up to two seconds, so there is time for that. */
const until = async (page, label, n) => { for (let i = 0; i < 60; i++) { if ((await links(page, label)) === n) return true; await page.waitForTimeout(50); } return false; };
const place = (page, label) => page.evaluate((label) => { const a = [...document.querySelectorAll('[data-header] .link')].find((x) => x.textContent.trim() === label), r = a.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, label);

async function check(page, path) {
  await page.goto(server.url + path);
  await page.waitForFunction(() => document.documentElement.classList.contains('stage-on') && !document.documentElement.classList.contains('loading'), null, { timeout: 40000 });
  await page.waitForTimeout(900);
  const most = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  // Every scroll position: the brand and the links are visible, still and on top of everything.
  for (let i = 0; i <= 16; i++) {
    const bad = await page.evaluate((y) => new Promise((done) => { scrollTo({ top: y, behavior: 'instant' }); requestAnimationFrame(() => requestAnimationFrame(() => {
      done([...document.querySelectorAll('[data-header] .brand, [data-header] .list > li > .link, [data-menu-button]')].filter((a) => getComputedStyle(a).display !== 'none' && a.getClientRects().length && getComputedStyle(a).visibility !== 'hidden').filter((a) => { const r = a.getBoundingClientRect(), on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top < 0 || r.bottom > 110 || !on || !(a.contains(on) || on.contains(a)) || !on.closest('[data-header]'); }).map((a) => a.textContent.trim()));
    })); }), (most * i) / 16);
    say(!bad.length, `${path} at ${Math.round((most * i) / 16)}: ${bad.join(', ')} covered or gone`);
  }
  for (const [name, k] of [['top', 0], ['middle', 0.5], ['bottom', 1]]) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), most * k);
    for (const label of Object.keys(NEED)) {
      const at = await place(page, label), open = async (how) => say(await until(page, label, NEED[label]), `${path} ${name}: ${label} by ${how}, ${await links(page, label)} of ${NEED[label]}`), shut = async (how) => say(await until(page, label, 0), `${path} ${name}: ${label} does not close ${how}`);
      if (kind === 'touch') {
        await page.touchscreen.tap(at.x, at.y);
        await open('tap');
        say(new URL(page.url()).pathname.replace(/\/$/, '') === path.replace(/\/$/, ''), `${path} ${name}: the first tap on ${label} went to ${page.url()}`);
        // Somewhere on the page with no link near it: a browser gives a tap to the nearest link.
        const free = await page.evaluate(() => { const plain = (x, y) => !document.elementFromPoint(x, y)?.closest('a, button, input, textarea, [data-header]'); for (let y = 720; y > 300; y -= 30) for (const x of [590, 300, 900, 40, 1140]) if ([0, -32, 32].every((dx) => [0, -32, 32].every((dy) => plain(x + dx, y + dy)))) return { x, y }; });
        await page.touchscreen.tap(free.x, free.y);
        await shut('by a tap beside it');
        continue;
      }
      await page.mouse.move(at.x, at.y);
      await open('hover');
      // Slowly down into the list, through whatever lies between.
      await page.mouse.move(at.x + 8, at.y + 95, { steps: 14 });
      await open('hover, moved into the list');
      await page.mouse.move(width / 2 - 200, height - 200);
      await shut('when the pointer leaves');
      await page.evaluate((label) => { const all = [...document.querySelectorAll('[data-header] a, [data-header] button')].filter((e) => e.getClientRects().length && !e.closest('.submenu')), i = all.findIndex((e) => e.textContent.trim() === label && e.matches('.link')); all[i - 1].focus({ preventScroll: true }); }, label);
      await page.keyboard.press('Tab');
      if (await page.evaluate((label) => document.activeElement.textContent.trim() !== label, label)) for (let i = 0; i < 9 && (await page.evaluate((label) => document.activeElement.textContent.trim() !== label, label)); i++) await page.keyboard.press('Tab');
      await open('keyboard');
      await page.keyboard.press('Escape');
      await shut('by Escape');
      await page.evaluate(() => document.activeElement.blur());
    }
  }
}
const context = { viewport: { width, height }, hasTouch: kind !== 'mouse' };
await Promise.all(Array.from({ length: 4 }, async () => {
  const c = await browser.newContext(context), page = await c.newPage();
  await page.addInitScript(() => localStorage.setItem('auraliss-sound', 'off'));
  page.on('pageerror', (e) => failed.push(`error: ${e.message}`));
  while (queue.length) { await check(page, queue.shift()); if (kind === 'mouse') await page.mouse.move(400, 700); }
  await c.close();
}));

// After a change of page without a reload the menus still work.
if (kind === 'mouse') {
  const page = await browser.newPage(context);
  await page.addInitScript(() => localStorage.setItem('auraliss-sound', 'off'));
  await page.goto(`${server.url}/contact`);
  await page.waitForFunction(() => !document.documentElement.classList.contains('loading'));
  await page.evaluate(() => { window.same = true; });
  for (const [label, child, to] of [['Products', 'Eidos', '/products/eidos'], ['Services', 'Automation as a Service', '/services/automation'], ['Products', 'Guardian', '/products/guardian']]) {
    const at = await place(page, label);
    await page.mouse.move(at.x, at.y);
    say(await until(page, label, NEED[label]), `before going to ${to}: ${label} does not open`);
    await page.locator('[data-header] .submenu a', { hasText: child }).first().click();
    await page.waitForURL(`**${to}**`);
    await page.waitForTimeout(1500);
    say(await page.evaluate(() => window.same === true), `${to} was loaded as a new page`);
    say((await links(page, label)) === 0, `${to}: the list still covers the new page`);
    await page.mouse.move(500, 600);
    for (const l of Object.keys(NEED)) { const p = await place(page, l); await page.mouse.move(p.x, p.y); say(await until(page, l, NEED[l]), `${to}, after a change of page: ${l} does not open`); await page.mouse.move(500, 600); await page.waitForTimeout(80); }
  }
}
await browser.close();
server.close();
console.log(`Header, ${kind}, ${width} x ${height}: ${checks} checks on ${pages} pages, ${failed.length} failed`);
if (failed.length) { console.log([...new Set(failed)].slice(0, 40).map((f) => '  ' + f).join('\n')); process.exitCode = 1; }
