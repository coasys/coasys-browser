/** Pictures of the mock-up of the home that begins with me: PORT=… node scripts/shot-me.mjs <folder> [name …]. Without names all of them, four at a time. */
import { mkdirSync } from 'node:fs';
import { chromium, port } from './lib.mjs';
const [out, ...only] = process.argv.slice(2);
if (!(await fetch(`http://127.0.0.1:${port()}/`).then((r) => r.ok, () => false))) throw new Error('nothing is served there');
mkdirSync(out, { recursive: true });
const SIZES = { '': { width: 1440, height: 900 }, '-phone': { width: 390, height: 844 } };
const all = [];
const add = (name, query, look = 'dark', size = undefined) => { for (const [k, v] of Object.entries(SIZES)) if (size === undefined || size === k) all.push({ name: `${name}${k}`, query, look, v }); };
for (const l of ['a', 'b']) for (const [n, w] of [[2, 'signed-in'], [3, 'connecting'], [4, 'every-day']]) add(`${n}-${w}-${l}`, `layout=${l}&scene=${n}`);
add('2-signed-in-b-light', 'layout=b&scene=2', 'light');
add('4-every-day-b-light', 'layout=b&scene=4', 'light');
for (const [n, w] of [[1, 'first-time'], [5, 'me-opened'], [6, 'host-opened'], ['6b', 'laptop-opened'], [7, 'this-app'], [8, 'two-nodes'], [9, 'host-away'], ['9b', 'session-ended'], ['9c', 'slow-node']]) add(`${n}-${w}`, `layout=b&scene=${n}`);
add('1-first-time-a', 'layout=a&scene=1');
for (const n of [[8, 'two-nodes'], [9, 'host-away']]) add(`${n[0]}-${n[1]}-a`, `layout=a&scene=${n[0]}`);
add('forty-a', 'layout=a&scene=4&many=32');
add('forty-b', 'layout=b&scene=4&many=32');
const list = all.filter((x) => !only.length || only.some((o) => x.name === o || x.name.startsWith(`${o}-`) || x.name.startsWith(o + '.')));
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--disable-gpu'] });
const one = async ({ name, query, look, v }) => {
  const context = await browser.newContext({ viewport: v });
  await context.addInitScript((l) => localStorage.setItem('look', l), `glow-${look}`);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(name, 'PAGEERROR', String(e.stack).slice(0, 700)));
  await page.goto(`http://127.0.0.1:${port()}/?mock=me&still&bare&${query}`);
  await page.waitForFunction(() => window.mock && window.browser?.plane.settled(), null, { timeout: 9000 });
  await page.waitForTimeout(500);
  // Drawn without the graphics card: with it a strip of the land is missing now and then.
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/${name}.png` });
  await context.close();
};
await Promise.all([0, 1, 2, 3].map(async () => { for (let x; (x = list.shift()); ) await one(x).catch((e) => console.log(x.name, String(e).slice(0, 300))); }));
await browser.close();
