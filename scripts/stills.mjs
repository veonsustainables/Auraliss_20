/**
 * Photographs every character and machine on a transparent ground, into public/stills/.
 * Visitors without WebGL, and visitors who prefer reduced motion, see these pictures instead of the stage.
 *
 *   npm run dev -- --port 4331        in one terminal
 *   npm i --no-save playwright        once. It is not needed for anything else
 *   npm run stills                    or: npm run stills -- ayam zyren
 *
 * For goods it also prints where each thing is, in hundredths. Copy that into src/components/products/Detect.astro.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright').catch(() => { console.error('This script needs Playwright:  npm i --no-save playwright'); process.exit(1); });
const address = process.env.SITE ?? 'http://localhost:4331', only = process.argv.slice(2);

const shots = {
  zyren: { moment: { does: '', keys: [{ at: 0, yaw: -12, pose: 'cross', face: 'smirk' }] }, box: [600, 1000] },
  ayam: { moment: { does: '', outfit: 'hat', keys: [{ at: 0, yaw: -16, face: 'happy' }] }, box: [900, 1000] },
  motor: { ask: { yaw: -28 }, box: [1300, 760] },
  apart: { actor: 'motor', ask: { yaw: -72, apart: 0.9, upright: 1 }, box: [280, 1180] },
  twin: { ask: { yaw: -28, scan: 1, split: 0 }, box: [1300, 760] },
  nimolink: { actor: 'motor', ask: { yaw: -28, clamp: 1, tilt: 1 }, box: [1300, 760] },
  goods: { ask: { yaw: -4 }, box: [1560, 620] },
};

mkdirSync('public/stills', { recursive: true });
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });
const page = await browser.newPage({ viewport: { width: 1700, height: 1200 }, deviceScaleFactor: 1 });
await page.goto(`${address}/research`);
await page.waitForFunction(() => window.__stage?.() && document.documentElement.classList.contains('stage-on'), null, { timeout: 60000 });

for (const [name, { actor = name, ask = {}, moment, box, scene = 'studio' }] of Object.entries(shots)) {
  if (only.length && !only.includes(name)) continue;
  await page.evaluate(({ actor, ask, moment, box, scene }) => {
    document.querySelector('main').innerHTML = `<div style="height:1200px"></div><section data-scene="${scene}" style="height:1200px;display:grid;place-items:center"><div data-actor="${actor}" data-ask='${JSON.stringify(ask)}' ${moment ? `data-at="1" data-moment='${JSON.stringify(moment)}'` : ''} style="width:${box[0]}px;height:${box[1]}px"></div></section>`;
    scrollTo(0, 1200);
    return window.__stage().setPage().all;
  }, { actor, ask, moment, box, scene });
  await page.waitForTimeout(8000);
  const { data, places } = await page.evaluate(async (actor) => {
    const { renderer, layer } = window.__stage(), { width: W, height: H } = layer, raw = new Uint16Array(W * H * 4);
    await new Promise((done) => requestAnimationFrame(done));
    renderer.readRenderTargetPixels(layer, 0, 0, W, H, raw);
    const half = (h) => { const e = (h >> 10) & 31, f = h & 1023; return (h & 32768 ? -1 : 1) * (e ? (e === 31 ? 65504 : 2 ** (e - 15) * (1 + f / 1024)) : 2 ** -14 * (f / 1024)); };
    // The same tone curve as src/stage/picture.ts.
    const tone = (c) => { const x = Math.min(...c), off = x < 0.08 ? x - 6.25 * x * x : 0.04; c = c.map((v) => v - off); const peak = Math.max(...c); if (peak < 0.76) return c; const d = 0.24, next = 1 - (d * d) / (peak + d - 0.76), g = 1 - 1 / (0.15 * (peak - next) + 1); return c.map((v) => (v * next / peak) * (1 - g) + next * g); };
    const screen = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
    const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const solid = make(W, H), bright = make(W, H), a = new ImageData(W, H), b = new ImageData(W, H);
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4, alpha = Math.min(1, half(raw[i + 3]));
      if (alpha < 0.004) continue;
      const c = [0, 1, 2].map((k) => half(raw[i + k]) / Math.max(alpha, 0.001));
      tone(c).forEach((v, k) => { a.data[o + k] = screen(Math.max(0, v)); });
      a.data[o + 3] = alpha * 255;
      if (Math.max(...c) * alpha > 1.5) { b.data[o] = 44; b.data[o + 1] = 221; b.data[o + 2] = 203; b.data[o + 3] = 255; }
      if (alpha > 0.1 && c.some((v) => v > 0.004)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, H - 1 - y); y1 = Math.max(y1, H - 1 - y); }
    }
    solid.getContext('2d').putImageData(a, 0, 0);
    bright.getContext('2d').putImageData(b, 0, 0);
    const pad = 14, w = x1 - x0 + pad * 2, h = y1 - y0 + pad, out = make(w, h), g = out.getContext('2d');
    g.translate(pad - x0, pad - y0);
    // The glow around the lit parts.
    g.filter = 'blur(16px)'; g.globalAlpha = 0.75; g.drawImage(bright, 0, 0);
    g.filter = 'none'; g.globalAlpha = 1; g.drawImage(solid, 0, 0);
    const seen = actor === 'goods' ? window.__stage().inspect().seen : [], k = W / innerWidth, part = (v, all) => Math.round((v / all) * 1000) / 10;
    return { data: out.toDataURL('image/webp', 0.86), places: seen.map((s) => [part(s.x * k - x0 + pad, w), part(s.y * k - y0 + pad, h), part(s.w * k, w), part(s.h * k, h)]).concat(seen.length ? [[w, h]] : []) };
  }, actor);
  const file = Buffer.from(data.split(',')[1], 'base64');
  writeFileSync(`public/stills/${name}.webp`, file);
  console.log(`${name}.webp  ${Math.round(file.length / 1024)} KB`, places.length ? JSON.stringify(places) : '');
}
await browser.close();
