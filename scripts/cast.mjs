/**
 * Checks src/data/moments.ts against the built pages: every action has one block of text on its page, every block has an action, only Ayam is on his page and only Zyren on hers,
 * nobody is on a page without them, every action is a single one, and Ayam wears his hard hat in at least 70 % of his. Writes the table to docs/expressions.md.
 *   npm run build && npm run cast
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { moments } from '../src/data/moments.ts';

const FILES = { home: 'index.html', products: 'products/index.html', ayam: 'products/ayam/index.html', zyren: 'products/zyren/index.html', agents: 'agents/index.html', automation: 'services/automation/index.html' }, NAMES = { home: 'Home', products: 'Products', ayam: 'Ayam', zyren: 'Zyren', agents: 'Agents', automation: 'Automation as a Service, on phones' };
const WEAR = { none: 'as he is, without the hat', hat: 'hard hat', scientist: 'lab coat and glasses', sunglasses: 'sunglasses' }, wrong = [], rows = [];
const html = (file) => readFileSync(`dist/${file}`, 'utf8'), acts = (file) => [...html(file).matchAll(/data-act="([^"]*)"/g)].map((m) => m[1]), cast = (file) => [...html(file).matchAll(/data-actor="(ayam|zyren)"/g)].map((m) => m[1]);

if (!existsSync('dist')) { console.error('Run npm run build first.'); process.exit(1); }
for (const file of readdirSync('dist', { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.html') && !Object.values(FILES).includes(f))) if (cast(file).length || acts(file).length) wrong.push(`${file}: nobody belongs on this page`);
for (const [page, list] of Object.entries(moments)) {
  const there = acts(FILES[page]), known = Object.keys(list).map((key) => `${page}/${key}`), who = new Set(cast(FILES[page]));
  known.filter((k) => there.filter((t) => t === k).length !== 1).forEach((k) => wrong.push(`${k}: ${there.filter((t) => t === k).length} blocks of text on the page`));
  there.filter((t) => !known.includes(t)).forEach((t) => wrong.push(`${FILES[page]}: ${t} is not in src/data/moments.ts`));
  if (page === 'ayam' || page === 'zyren') for (const w of who) if (w !== page) wrong.push(`${FILES[page]}: ${w} does not belong on this page`);
  for (const [key, pair] of Object.entries(list)) for (const [name, m] of Object.entries(pair)) {
    if (!who.has(name)) wrong.push(`${page}/${key}: ${name} has no place on the page`);
    // One calm action: how they stand, the action, how it ends. Zyren's walk is the only longer one.
    if (!m.walks && m.keys.length > 4) wrong.push(`${page}/${key} ${name}: ${m.keys.length} keys are more than one action`);
    const faces = m.keys.map((k) => k.face).filter(Boolean);
    rows.push({ page, key, who: name, does: m.does, faces: faces.filter((f, i) => f !== faces[i - 1]), outfits: [m.outfit ?? 'none'] });
  }
}
const his = rows.filter((r) => r.who === 'ayam'), hats = his.filter((r) => r.outfits[0] === 'hat'), share = Math.round((hats.length / his.length) * 100);
if (share < 70) wrong.push(`the hard hat is on in only ${share} % of Ayam's actions`);
const wears = (r) => (r.who === 'zyren' ? r.outfits.map((o) => (o === 'none' ? 'overcoat' : o === 'scientist' ? 'overcoat turned white, glasses' : WEAR[o])) : r.outfits.map((o) => WEAR[o])).join(', then ');
let text = `# Actions, expressions and outfits\n\nWritten by \`npm run cast\` from [src/data/moments.ts](../src/data/moments.ts). Change it there, not here.\n\nAyam wears his hard hat in **${hats.length} of his ${his.length} actions (${share} %)**. Without it: ${his.filter((r) => !hats.includes(r)).map((r) => `${NAMES[r.page]}, "${r.key}" (${wears(r)})`).join('; ')}.\n`;
for (const page of Object.keys(moments)) text += `\n## ${NAMES[page]}: ${Object.keys(moments[page]).length} blocks of text\n\n| Block | Who | What they do | Face | Wears |\n|---|---|---|---|---|\n${rows.filter((r) => r.page === page).map((r) => `| ${r.key} | ${NAMES[r.who]} | ${r.does} | ${r.faces.join(', then ')} | ${wears(r)} |`).join('\n')}\n`;
writeFileSync('docs/expressions.md', text);
console.log(`${rows.length} actions beside ${Object.values(moments).reduce((n, l) => n + Object.keys(l).length, 0)} blocks of text on ${Object.keys(moments).length} pages. Hard hat: ${hats.length} of ${his.length} (${share} %).`);
if (wrong.length) { console.error('  ' + wrong.join('\n  ')); process.exitCode = 1; }
