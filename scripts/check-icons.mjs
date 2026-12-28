/**
 * The icons are in the build: with no way out of this machine every icon on every kind of page is drawn, each name a shape can give
 * has its drawing, in each weight, and a name that is none has the neutral one. `scripts/serve.sh` first.
 *
 *   PORT=4179 node scripts/check-icons.mjs
 */
import { readdirSync, readFileSync } from 'node:fs';
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const set = new URL('../.we/packages/design-system/3-primitives/node_modules/@phosphor-icons/core/assets/', import.meta.url);
const names = readdirSync(new URL('regular/', set)).map((f) => f.slice(0, -4));
const trees = readdirSync(new URL('../trees/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.tree')).map((f) => readFileSync(new URL(`../trees/${f}`, import.meta.url), 'utf8'));
const said = [...new Set(trees.flatMap((t) => [...t.matchAll(/^\s+ICON "?([\w-]+)"?/gm)].map((m) => m[1])))];
ok(`the ${said.length} names our own shapes give are in the set`, said.length > 5 && said.every((n) => names.includes(n)), said.filter((n) => !names.includes(n)));

const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const out = [];
await context.route(/^(?!http:\/\/127\.0\.0\.1|data:|blob:)/, (r) => (out.push(r.request().url()), r.abort()));
const p = await person(context, { shut: true });
const bare = () => p.page.evaluate(() => {
  const all = [];
  const walk = (root) => { for (const e of root.querySelectorAll('*')) { if (e.localName === 'we-icon' && e.getBoundingClientRect().width) all.push(e); if (e.shadowRoot) walk(e.shadowRoot); } };
  walk(document);
  return { all: all.length, bare: all.filter((e) => !e.shadowRoot?.querySelector('svg path, svg circle, svg rect, svg line, svg polyline, svg polygon, [role=img]')).map((e) => e.getAttribute('name')) };
});
let drawn = 0;
const missing = [];
for (const path of [[], ['hall|'], ['hall|', 'hall|Task'], ['coasys|'], ['tool-library|'], ['field-guide|'], ['circle|Habit'], ['notes|']]) {
  await p.go(...path);
  await p.settle(400);
  const b = await bare();
  drawn += b.all;
  missing.push(...b.bare.map((n) => `${path.at(-1)}: ${n}`));
}
ok(`with no connection all ${drawn} icons on eight pages are drawn`, drawn > 40 && !missing.length, missing);
const each = await p.page.evaluate(async (names) => {
  const bad = [];
  const box = document.createElement('div');
  document.body.append(box);
  const draw = async (name, weight) => { const e = document.createElement('we-icon'); e.setAttribute('name', name); e.setAttribute('weight', weight); box.append(e); return e; };
  const inside = (e) => e.shadowRoot.querySelector('svg')?.innerHTML ?? '';
  let cube = '';
  for (const weight of ['regular', 'thin', 'light', 'bold', 'fill', 'duotone']) {
    const all = await Promise.all(names.map((n) => draw(n, weight)));
    for (let i = 0; i < 100 && all.some((e) => !inside(e)); i++) await new Promise((r) => setTimeout(r, 50));
    const neutral = inside(all[names.indexOf('cube')]);
    if (weight === 'regular') cube = neutral;
    all.forEach((e, i) => { if (!inside(e) || (names[i] !== 'cube' && inside(e) === neutral)) bad.push(`${weight} ${names[i]}`); });
    box.replaceChildren();
  }
  const odd = await draw('no-such-icon', 'regular');
  const proto = await draw('constructor', 'regular');
  await new Promise((r) => setTimeout(r, 200));
  return { bad, odd: inside(odd) === cube && inside(proto) === cube };
}, names);
ok(`each of the ${names.length} names has its drawing, in six weights`, !each.bad.length, each.bad.slice(0, 10));
ok('a name that is none has the neutral one', each.odd);
ok('nothing was asked for outside of this machine', !out.length, out.slice(0, 5));
ok('no errors in the page', !p.errors.length, p.errors);
await browser.close();
end();
