/** Serves a built site on a free port, for the tests in this folder. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.json': 'application/json' };
/** A site built for a folder (SITE_BASE, as on GitHub Pages) is served in that folder and the way GitHub does it: a page without a slash at the end is sent on, and a wrong address gets the page for it. */
export async function serve(folder) {
  const root = resolve(folder), base = readFileSync(join(root, 'index.html'), 'utf8').match(/(?:src|href)="(\/[^"]*?)\/_astro\//)?.[1] ?? '', server = createServer((req, res) => {
    const { pathname, search } = new URL(req.url, 'http://x'), inside = pathname === base || pathname.startsWith(`${base}/`);
    let file = join(root, decodeURIComponent(inside ? pathname.slice(base.length) : '/404.html')), code = inside ? 200 : 404;
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (base && !pathname.endsWith('/')) return void res.writeHead(301, { location: `${pathname}/${search}` }).end();
      file = join(file, 'index.html');
    }
    if (!existsSync(file)) { file = join(root, '404.html'); code = 404; }
    res.writeHead(code, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise((done) => server.listen(0, done));
  return { url: `http://localhost:${server.address().port}${base}`, base, close: () => server.close() };
}
/** The address of every page of a built site, without redirects and the page for a wrong address. */
export function pagesOf(folder) {
  return readdirSync(folder, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('index.html') && readFileSync(join(folder, f), 'utf8').includes('data-page=')).map((f) => '/' + f.replace(/\/?index\.html$/, '')).sort();
}

/** Phones load Ayam and Zyren only when they come near. This goes down the page once, waits until everybody who has a place is there, and goes back to the top. */
export async function wake(page) {
  await page.waitForFunction(() => window.__stage?.()?.actors && !document.documentElement.classList.contains('loading'), null, { timeout: 40000 });
  if (!(await page.evaluate(() => matchMedia('(max-width: 63.99rem)').matches))) return;
  await page.evaluate(async () => {
    const at = scrollY;
    for (const m of document.querySelectorAll('[data-actor="ayam"], [data-actor="zyren"]')) {
      if (!m.getClientRects().length) continue;
      scrollTo({ top: m.getBoundingClientRect().top + scrollY - innerHeight * 0.4, behavior: 'instant' });
      for (let i = 0; i < 400 && !window.__stage().actors.has(m.dataset.actor); i++) await new Promise((d) => setTimeout(d, 50));
    }
    scrollTo({ top: at, behavior: 'instant' });
  });
}
