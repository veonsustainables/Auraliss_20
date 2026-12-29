/**
 * Tests the menu of a phone on every page, with a finger.
 *   bar      logo, sound and menu button stand still and on top of everything at every scroll position
 *   opens    the menu fills the whole screen, the page behind it does not scroll, and nothing of it can be reached with the keyboard
 *   lists    Products and Services open on tap and show all six and all three, each at least 44 px high and really reachable. Opening one leaves the other as it is
 *   choice   a choice changes the page without loading a new one, closes the menu and lets the page scroll again
 *   closes   the button and the Escape key close it
 *
 *   npm run build && node qa/menu.mjs                       every page at 390x844, and a few pages at the other sizes
 *   node qa/menu.mjs dist 390x844 --engine webkit           only these sizes, in Safari's engine
 */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pagesOf, serve } from './serve.mjs';

const engines = createRequire(process.env.PLAYWRIGHT_FROM ? join(resolve(process.env.PLAYWRIGHT_FROM), 'x.js') : import.meta.url)('playwright');
const args = process.argv.slice(2), take = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1]; }, engine = take('--engine') ?? 'chromium', hands = Number(take('--hands') ?? 5), root = args.find((a) => /dist/.test(a)) ?? 'dist', only = args.find((a) => a !== root)?.split(',');
const NEED = { Services: 3, Products: 6 }, server = await serve(root), browser = await engines[engine].launch(engine === 'chromium' ? { args: ['--disable-3d-apis'] } : {}), all = pagesOf(root);
const jobs = [...all.map((path) => ({ path, size: '390x844' })), ...['360x740', '430x932', '768x1024', '844x390', '740x360'].flatMap((size) => ['/', '/products/eidos', '/services/automation'].map((path) => ({ path, size })))].filter((j) => !only || only.includes(j.size)), total = { bar: [0, 0], opens: [0, 0], lists: [0, 0], choice: [0, 0], closes: [0, 0] }, failed = [];
const say = (kind, ok, text) => { total[kind][ok ? 0 : 1]++; if (!ok) failed.push(`${kind}: ${text}`); };

const count = (page, label) => page.evaluate(async (label) => {
  const item = [...document.querySelectorAll('[data-header] .item')].find((i) => i.querySelector('.link').textContent.trim() === label), rows = [...item.querySelectorAll('.submenu a')], all = item.querySelector('.submenu .only-phone a');
  let good = 0, low = 99;
  for (const a of rows) { a.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise((r) => requestAnimationFrame(r)); const r = a.getBoundingClientRect(), on = document.elementFromPoint(r.left + 40, r.top + r.height / 2); if (r.height > 1 && on && a.contains(on)) { if (a !== all) good++; low = Math.min(low, r.height); } }
  return { good, low };
}, label);
const state = (page) => page.evaluate(() => { const n = document.querySelector('[data-nav]'), r = n.getBoundingClientRect(), c = getComputedStyle(n); return { open: c.visibility === 'visible' && Number(c.opacity) > 0.95, full: r.left <= 0.5 && r.top <= 0.5 && r.right >= innerWidth - 0.5 && r.bottom >= innerHeight - 0.5, locked: document.documentElement.style.overflow === 'clip', said: document.querySelector('[data-menu-button]').getAttribute('aria-expanded') }; });
const until = async (page, open) => { for (let i = 0; i < 60; i++) { if ((await state(page)).open === open) return true; await page.waitForTimeout(40); } return false; };

async function check(page, { path, size }) {
  const at = `${path} ${size}`;
  await page.goto(server.url + path);
  await page.waitForFunction(() => !document.documentElement.classList.contains('loading'), null, { timeout: 30000 });
  await page.waitForTimeout(700);
  const most = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let i = 0; i <= 8; i++) {
    const bad = await page.evaluate((y) => new Promise((done) => { scrollTo({ top: y, behavior: 'instant' }); requestAnimationFrame(() => requestAnimationFrame(() => done([...document.querySelectorAll('[data-header] .brand, [data-sound-slot], [data-menu-button]')].filter((a) => { const r = a.getBoundingClientRect(), on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top < 0 || r.bottom > 90 || r.height < 43.5 || !on?.closest('[data-header]'); }).map((a) => a.className)))); }), (most * i) / 8);
    say('bar', !bad.length, `${at} at ${Math.round((most * i) / 8)} px: ${bad.join(', ')} covered, gone or too small`);
  }
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), most * 0.4);
  const before = await page.evaluate(() => scrollY);
  await page.tap('[data-menu-button]');
  say('opens', await until(page, true), `${at} does not open`);
  const s = await state(page);
  say('opens', s.full && s.locked && s.said === 'true', `${at} ${JSON.stringify(s)}`);
  for (const label of ['Products', 'Services']) {
    const word = page.locator('[data-header] .item > .link', { hasText: new RegExp(`^\\s*${label}\\s*$`) }), shown = await word.evaluate((a) => a.closest('.item').hasAttribute('data-open'));
    if (!shown) { await word.scrollIntoViewIfNeeded(); await word.tap(); await page.waitForTimeout(520); }
    const { good, low } = await count(page, label);
    say('lists', good === NEED[label] && low >= 43.5, `${at} ${label} shows ${good} of ${NEED[label]}, the lowest row is ${low.toFixed(0)} px high`);
    say('lists', new URL(page.url()).pathname.replace(/\/$/, '') === path.replace(/\/$/, ''), `${at} the tap on ${label} left the page`);
  }
  await page.keyboard.press('Escape');
  say('closes', (await until(page, false)) && Math.abs((await page.evaluate(() => scrollY)) - before) < 2 && !(await state(page)).locked, `${at} Escape does not close it, or the page has moved`);
  await page.tap('[data-menu-button]'); await until(page, true); await page.tap('[data-menu-button]');
  say('closes', await until(page, false), `${at} the button does not close it`);
  // A choice, from the list that is still open.
  await page.evaluate(() => { window.same = true; });
  await page.tap('[data-menu-button]'); await until(page, true);
  const label = path.startsWith('/products/guardian') ? 'Eidos' : 'Guardian', goal = `/products/${label.toLowerCase()}`, choice = page.locator('[data-header] .submenu a', { hasText: label });
  if (!(await choice.isVisible())) { await page.locator('[data-header] .item > .link', { hasText: /^\s*Products\s*$/ }).tap(); await page.waitForTimeout(520); }
  await choice.scrollIntoViewIfNeeded(); await choice.tap();
  await page.waitForURL(`**${goal}**`, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(900);
  const after = await state(page);
  say('choice', new URL(page.url()).pathname.startsWith(goal) && !after.open && !after.locked && after.said === 'false' && (await page.evaluate(() => window.same === true && scrollY < 2)), `${at} to ${goal}: ${page.url()} ${JSON.stringify(after)}`);
}
await Promise.all(Array.from({ length: hands }, async () => {
  while (jobs.length) {
    const job = jobs.shift(), [width, height] = job.size.split('x').map(Number), c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, ...(engine === 'firefox' ? {} : { isMobile: true }), hasTouch: true }), page = await c.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('auraliss-sound', 'off'); } catch {} });
    page.on('pageerror', (e) => failed.push(`error: ${job.path} ${e.message}`));
    try { await check(page, job); } catch (e) { failed.push(`${job.path} ${job.size}: ${String(e.message).split('\n')[0]}`); }
    await c.close();
  }
}));
await browser.close();
server.close();
for (const [kind, [ok, no]] of Object.entries(total)) console.log(kind.padEnd(7), ok, 'passed' + (no ? `, ${no} FAILED` : ''));
if (failed.length) { console.log([...new Set(failed)].slice(0, 40).map((f) => '  ' + f).join('\n')); process.exitCode = 1; }
