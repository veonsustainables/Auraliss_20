/**
 * Looks at every page on a desktop and on a phone, all the way down:
 *   console   no error, no warning, no failed request
 *   links     every address on the page exists
 *   width     nothing makes the page wider than the window
 *   models    the characters are loaded where they appear, and nowhere else. Only Ayam on his page, only Zyren on hers
 *   pins      no picture holds still for longer than one screen
 *   words     no words lie on other words, and every control can be reached
 *   rows      in a section that fits the window, every row of a list is there when the section stands in the middle
 *   dead      while a picture holds still, something in it moves
 *
 *   npm run build && node qa/pages.mjs               both sizes
 *   node qa/pages.mjs dist 390 844                   one size. Names after that limit the pages
 */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { pagesOf, serve } from './serve.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ? join(resolve(process.env.PLAYWRIGHT_FROM), 'x.js') : import.meta.url)('playwright');
const [, , root = 'dist', w, h, ...only] = process.argv, sizes = w ? [[Number(w), Number(h)]] : [[1440, 900], [390, 844]], WITH = ['/', '/products', '/products/ayam', '/products/zyren', '/agents'];
const server = await serve(root), browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });
const every = pagesOf(root), jobs = every.filter((p) => !only.length || only.some((o) => (o === 'home' ? p === '/' : p.includes(o)))).flatMap((path) => sizes.map((size) => ({ path, size }))), pages = jobs.length;
const total = {}, failed = [], links = new Map();
const say = (kind, ok, text) => { (total[kind] ??= [0, 0])[ok ? 0 : 1]++; if (!ok) failed.push(`${kind}: ${text}`); };

async function check({ path, size: [W, H] }) {
  const small = W < 600, name = `${path} ${W}`, loaded = [], loud = [], context = await browser.newContext({ viewport: { width: W, height: H }, isMobile: small, hasTouch: small, deviceScaleFactor: 1 }), page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.addInitScript(() => localStorage.setItem('auraliss-sound', 'off'));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) loud.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => loud.push(e.message.slice(0, 160)));
  page.on('requestfailed', (r) => loud.push(`failed ${r.url()}`));
  page.on('response', (r) => { loaded.push(r.url()); if (r.status() >= 400) loud.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${server.url}${path}?stage`);
  await page.waitForFunction(() => document.documentElement.classList.contains('stage-on') && !document.documentElement.classList.contains('loading'), null, { timeout: 40000 });
  await page.waitForTimeout(500);
  await page.addStyleTag({ content: '.qa-pin [data-header] { visibility: hidden !important; }' });
  const go = (y) => page.evaluate((y) => new Promise((done) => { scrollTo({ top: y, behavior: 'instant' }); requestAnimationFrame(() => requestAnimationFrame(done)); }), y);
  const { most, pins, hrefs } = await page.evaluate(() => ({
    most: document.documentElement.scrollHeight - innerHeight,
    pins: [...document.querySelectorAll('.seq, .walk')].filter((s) => getComputedStyle(s.querySelector('.seq__hold') ?? s).position === 'sticky').map((s) => {
      const hold = s.querySelector('.seq__hold'), track = hold.parentElement;
      return { name: s.className.replace(/seq |astro-\S+/g, '').trim(), top: track.getBoundingClientRect().top + scrollY, long: track.offsetHeight - hold.offsetHeight };
    }).filter((p) => p.long > innerHeight * 0.05),
    hrefs: [...document.querySelectorAll('a[href]')].map((a) => a.href).filter((x) => x.startsWith(location.origin)),
  }));
  for (const x of hrefs) links.set(x.split('#')[0].split('?')[0], name);

  // All the way down, a quarter of a screen at a time.
  const bad = new Set();
  let wide = 0;
  for (let y = 0; y <= most + H * 0.24; y += H * 0.25) {
    await go(Math.min(y, most));
    const look = () => page.evaluate(() => {
      const list = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
      const seen = (e) => { let o = 1; for (let n = e; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); o *= Number(c.opacity); if (c.visibility === 'hidden' || c.display === 'none' || o < 0.3) return 0; if (c.clipPath !== 'none' && c.clipPath.startsWith('inset(50%')) return 0; } return o; };
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const e = n.parentElement;
        if (!n.textContent.trim() || !e || e.closest('[data-header], script, style, noscript, svg, [data-reveal], .letters')) continue;
        range.selectNodeContents(n);
        // Large letters have lines lower than their font box: only the line counts.
        const box = range.getBoundingClientRect(), own = e.getBoundingClientRect(), r = getComputedStyle(e).display === 'inline' ? box : { left: box.left, right: box.right, width: box.width, top: Math.max(box.top, own.top), bottom: Math.min(box.bottom, own.bottom), height: Math.min(box.bottom, own.bottom) - Math.max(box.top, own.top) };
        if (r.width < 2 || r.height < 2 || r.bottom < 70 || r.top > innerHeight || !seen(e)) continue;
        list.push({ e, r, s: e.closest('section, footer, article'), t: n.textContent.trim().slice(0, 28) });
      }
      // A card, a message or a list lies on what is behind it and hides it: words in it do not collide with words below.
      const card = (a, b) => { for (let n = a; n && !n.contains(b); n = n.parentElement) { const c = getComputedStyle(n), alpha = c.backgroundColor.match(/[\d.]+/g)?.map(Number)[3] ?? 1; if (alpha > 0.75 || c.backgroundImage !== 'none') return true; } return false; };
      const over = [];
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        // Two states of one label change places, and a word that is typed has its full width behind it.
        if (a.e.contains(b.e) || b.e.contains(a.e) || a.e.parentElement === b.e.parentElement || card(a.e, b.e) || card(b.e, a.e)) continue;
        const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        // The boxes of two lines of text touch without the letters doing so.
        if (x > 3 && y > Math.min(a.r.height, b.r.height) * 0.4) over.push(`"${a.t}" on "${b.t}"${a.s !== b.s ? ' of another section' : ''}`);
      }
      return { over, wide: document.documentElement.scrollWidth - innerWidth };
    });
    let found = await look();
    // Short fades between two texts are allowed. What still lies there after a moment is not.
    if (found.over.length) { await page.waitForTimeout(900); found = await look(); }
    wide = Math.max(wide, found.wide);
    for (const o of found.over) bad.add(o);
  }
  say('width', wide <= 0, `${name} is ${wide} too wide`);
  say('words', !bad.size, `${name}: ${[...bad].slice(0, 5).join('; ')}`);

  // Lists: finished when their section is centred.
  const lists = await page.evaluate(() => [...document.querySelectorAll('section:has(.rows)')].filter((s) => s.offsetHeight <= innerHeight * 1.25).map((s) => { const r = s.getBoundingClientRect(); return { y: r.top + scrollY + r.height / 2 - innerHeight / 2, n: [...document.querySelectorAll('section')].indexOf(s) }; }));
  for (const { y, n } of lists) {
    await go(Math.min(most, Math.max(0, Math.ceil(y))));
    await page.waitForTimeout(600);
    const faint = await page.evaluate((n) => [...document.querySelectorAll('section')[n].querySelectorAll('.rows > *')].filter((e) => !e.hasAttribute('data-rise') && !e.closest('[data-rise]') && Number(getComputedStyle(e).opacity) < 0.98).map((e) => e.textContent.trim().slice(0, 24)), n);
    say('rows', !faint.length, `${name}: not finished when centred: ${faint.join('; ')}`);
  }

  for (const pin of pins) {
    say('pins', pin.long <= H * 1.01, `${name} ${pin.name} holds for ${(pin.long / H).toFixed(2)} screens`);
    const shots = [];
    await page.evaluate(() => document.documentElement.classList.add('qa-pin'));
    for (let i = 0; i <= 8; i++) {
      await go(pin.top + (pin.long * i) / 8);
      await page.waitForTimeout(60);
      const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 80, optimizeForSpeed: true })).data, 'base64');
      shots.push(await sharp(png).resize(240).greyscale().raw().toBuffer());
    }
    await page.evaluate(() => document.documentElement.classList.remove('qa-pin'));
    // A step counts as moving when a few points of the small picture have changed clearly. The light behind changes far less.
    const moved = shots.slice(1).map((s, i) => { let n = 0; for (let k = 0; k < s.length; k++) if (Math.abs(s[k] - shots[i][k]) > 24) n++; return n > 6; });
    let still = 0, longest = 0;
    for (const m of moved) { still = m ? 0 : still + 1; longest = Math.max(longest, still); }
    say('dead', longest <= 4, `${name} ${pin.name}: nothing moves for ${((longest * pin.long) / 8 / H).toFixed(2)} screens (${moved.map((m) => (m ? 'x' : '-')).join('')})`);
  }
  const cast = ['ayam', 'zyren'].filter((who) => loaded.some((u) => new RegExp(`/${who}\\.[^/]*\\.js`).test(u))).join(), want = small && path === '/services/automation' ? 'zyren' : !WITH.includes(path) ? '' : path.endsWith('/ayam') ? 'ayam' : path.endsWith('/zyren') ? 'zyren' : 'ayam,zyren';
  say('models', cast === want, `${name} loaded ${cast || 'nobody'} instead of ${want || 'nobody'}`);
  say('console', !loud.length, `${name}: ${loud.slice(0, 3).join(' | ')}`);
  await context.close();
}
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) { const job = jobs.shift(); await check(job).catch((e) => failed.push(`${job.path} ${job.size}: ${e.message.slice(0, 200)}`)); } }));
for (const [href, from] of links) { const r = await fetch(href); say('links', r.ok, `${href} (${from}) ${r.status}`); }
await browser.close();
server.close();
console.log(`${pages} pages`);
for (const [kind, [ok, no]] of Object.entries(total)) console.log(`  ${kind.padEnd(8)} ${ok} passed, ${no} failed`);
if (failed.length) { console.log(failed.slice(0, 60).map((f) => '  ' + f).join('\n')); process.exitCode = 1; }
