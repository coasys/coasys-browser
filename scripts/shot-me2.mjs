/** Pictures of the second mock-up of the home that begins with me: PORT=… node scripts/shot-me2.mjs <folder> [name …]. Without names all of them. */
import { mkdirSync } from 'node:fs';
import { chromium, port } from './lib.mjs';
const [out, ...only] = process.argv.slice(2);
if (!(await fetch(`http://127.0.0.1:${port()}/`).then((r) => r.ok, () => false))) throw new Error('nothing is served there');
mkdirSync(out, { recursive: true });
const SIZES = { '': { width: 1440, height: 900 }, '-phone': { width: 390, height: 844 } };
const all = [];
const add = (name, query, steps, look = 'dark') => { for (const [k, v] of Object.entries(SIZES)) all.push({ name: `${name}${k}`, query, steps, look, v }); };
const G = ['home', 'garden|'], R = ['home', 'recipes|'];
add('1-home', '', []);
add('1-home-light', '', [], 'light');
add('1-forty', 'many=32', []);
add('1-forty-scrolled', 'many=32', [['up', 400]]);
add('2-shared', '', [['go', G]]);
add('2-shared-light', '', [['go', G]], 'light');
add('2-shared-call', 'call', [['go', G]]);
add('2-shared-hover', '', [['go', G], ['hover']]);
add('2-shared-panel', '', [['go', G], ['choose', 'garden|g3']]);
add('2-host-away', 'away', [['go', G]]);
add('2-tried-zoom-left', 'zoom=left', [['go', G]]);
add('3-private', '', [['go', R]]);
add('4-half', '', [['go', G], ['setLift', 'half']]);
add('4-half-light', '', [['go', G], ['setLift', 'half']], 'light');
add('4-half-call', 'call', [['go', G], ['setLift', 'half']]);
add('4-half-panel', '', [['go', G], ['choose', 'garden|g3'], ['setLift', 'half']]);
add('4-half-private', '', [['go', R], ['setLift', 'half']]);
add('4-half-forty', 'many=32', [['go', G], ['setLift', 'half']]);
add('5-my-places', '', [['go', G], ['setLift', 'full']]);
add('5-my-places-call', 'call', [['go', G], ['setLift', 'full']]);
add('5-my-places-forty', 'many=32', [['go', G], ['setLift', 'full']]);
add('8-share', 'call&share', [['go', G], ['setLift', 'half']]);
add('8-writing', '', [['go', G], ['write', 'Who has a ladder?']]);
add('8-writing-half', '', [['go', G], ['write', 'Who has a ladder?'], ['setLift', 'half']]);
add('6-me', '', [['go', G], ['setLift', 'half'], ['show', 'me']]);
add('6-me-light', '', [['go', G], ['setLift', 'half'], ['show', 'me']], 'light');
add('6-me-below', '', [['show', 'me'], ['down', 9999]]);
add('6-on-the-phone-remove', '', [['show', 'me'], ['phone', 'laptop']]);
add('6-on-the-phone-key', '', [['show', 'me'], ['phone', 'key']]);
add('6-key-log-saved', '', [['show', 'me'], ['press', 'Save my key log']]);
add('7-host', '', [['show', 'host']]);
add('7-laptop', '', [['show', 'laptop']]);
add('7-this-app', '', [['show', 'app']]);
const list = all.filter((x) => !only.length || only.some((o) => x.name === o || x.name.startsWith(o)));
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--disable-gpu'] });
const one = async ({ name, query, steps, look, v }) => {
  const context = await browser.newContext({ viewport: v });
  await context.addInitScript((l) => localStorage.setItem('look', l), `glow-${look}`);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(name, 'PAGEERROR', String(e.stack).slice(0, 700)));
  await page.goto(`http://127.0.0.1:${port()}/?mock=me&still&${query}`);
  await page.waitForFunction(() => window.mock && window.browser?.plane.settled(), null, { timeout: 9000 });
  await page.waitForTimeout(300);
  for (const [what, arg] of steps) {
    if (what === 'up') { await page.mouse.move(200, 300); await page.mouse.wheel(0, -arg); }
    else if (what === 'down') await page.evaluate((y) => { document.querySelector('.sh-level .me-cols').scrollTop = y; }, arg);
    else if (what === 'hover') await page.mouse.move(v.width - 90, v.height - 40);
    else if (what === 'write') { await page.locator('.sh-ask input').click(); await page.keyboard.type(arg); }
    else if (what === 'press') await page.locator('.srow', { hasText: arg }).getByRole('button').click();
    else await page.evaluate(([w, a]) => window.mock[w](a), [what, arg]);
    await page.waitForTimeout(what === 'go' ? 900 : 450);
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}.png` });
  await context.close();
};
await Promise.all([0, 1, 2, 3].map(async () => { for (let x; (x = list.shift()); ) await one(x).catch((e) => console.log(x.name, String(e).slice(0, 300))); }));
await browser.close();
