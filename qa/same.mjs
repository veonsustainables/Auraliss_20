/**
 * Compares two folders of pictures made by qa/shots.mjs, pixel by pixel.
 *
 *   node qa/same.mjs laptop-before laptop-after [--allow 0.05]
 *
 * A pixel counts as different when one of its colours is off by more than 24 of 255, which is far more than the grain in the background.
 * Lists every picture with more than `--allow` percent of such pixels, and pictures that are missing on one side.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
const args = process.argv.slice(2), at = args.indexOf('--allow'), allow = at < 0 ? 0.05 : Number(args.splice(at, 2)[1]), [a = 'laptop-before', b = 'laptop-after'] = args, here = import.meta.dirname;
const list = (dir) => readdirSync(join(here, dir), { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\/\d+\.jpg$/.test(f)), mine = list(a), other = new Set(list(b)), bad = [], raw = (f) => sharp(f).raw().toBuffer({ resolveWithObject: true });
let same = 0, exact = 0, worst = 0;
for (const f of mine) {
  if (!existsSync(join(here, b, f))) { bad.push(`${f}: only in ${a}`); continue; }
  other.delete(f);
  const [p, q] = await Promise.all([raw(join(here, a, f)), raw(join(here, b, f))]);
  if (p.info.width !== q.info.width || p.info.height !== q.info.height) { bad.push(`${f}: another size`); continue; }
  let off = 0, any = false, top = 1e9, bottom = -1;
  const n = p.info.width * p.info.height;
  for (let i = 0; i < n; i++) {
    const k = i * 3, d = Math.max(Math.abs(p.data[k] - q.data[k]), Math.abs(p.data[k + 1] - q.data[k + 1]), Math.abs(p.data[k + 2] - q.data[k + 2]));
    if (d) any = true;
    if (d > 24) { off++; const y = (i / p.info.width) | 0; if (y < top) top = y; bottom = y; }
  }
  const share = (off / n) * 100;
  worst = Math.max(worst, share);
  if (!any) exact++;
  if (share > allow) bad.push(`${f}: ${share.toFixed(2)} % of the pixels, between ${top} and ${bottom} px`); else same++;
}
other.forEach((f) => bad.push(`${f}: only in ${b}`));
console.log(`${same} of ${mine.length} pictures are the same (${exact} to the last pixel). The largest difference is ${worst.toFixed(2)} % of the pixels.`);
if (bad.length) { console.log(bad.join('\n')); process.exitCode = 1; }
