/**
 * The home with who is in each shared perspective on the ground below it: pictures of it, and a film in which something comes and goes.
 * All of it is made up. PORT=… node scripts/record-shared.mjs <folder> [film]
 */
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { placesFor, put } from './home-places.mjs';
import { launch, person } from './lib.mjs';
const out = process.argv[2];
const browser = await launch();
const open = async (name, viewport, scheme, n, more = {}) => {
  const context = await browser.newContext({ viewport, colorScheme: scheme, ...more });
  await context.addInitScript((l) => localStorage.setItem('look', l), `glow-${scheme}`);
  const p = await person(context, { shots: out, name, shut: true, one: true });
  await put(p.page, n);
  await p.settle(900);
  return p;
};
const [D, M] = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
if (process.argv[3] !== 'film') await Promise.all([['desk-dark', D, 'dark', 9], ['desk-light', D, 'light', 9], ['phone-dark', M, 'dark', 9], ['phone-light', M, 'light', 9], ['many-dark', D, 'dark', 40]].map(async ([name, view, scheme, n]) => {
  const p = await open('', view, scheme, n);
  await p.shot(name);
  // The same with one that is looked at.
  const [x, y] = await p.page.evaluate(() => { const { world, plane } = window.browser; const id = world.land.stays.find((s) => world.seen(s.id).name === 'Coasys')?.id; const r = plane.element(['home', id]).querySelector('.disc').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.page.mouse.move(x, y);
  await p.page.waitForTimeout(450);
  await p.shot(`${name}-open`);
  if (p.errors.length) console.log(name, p.errors.slice(0, 3));
}));
if (process.argv[3]) {
  const dir = mkdtempSync('/tmp/cb-video-');
  const p = await open('film-', D, 'dark', 9, { recordVideo: { dir, size: D } });
  const { page } = p;
  const who = await page.evaluate(() => window.browser.world.land.stays.filter((s) => s.side === 'out').map((s) => { const p = window.browser.world.seen(s.id); return [s.id, p.faces.filter((f) => f.on).map((f) => f.did)]; }).filter(([, f]) => f.length));
  const box = async (id) => page.evaluate((i) => { const r = window.browser.plane.element(['home', i]).querySelector('.disc').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
  const named = async (n) => page.evaluate((name) => window.browser.world.land.stays.find((s) => window.browser.world.seen(s.id).name === name).id, n);
  const flows = (what, id, ...a) => page.evaluate(([w, i, more]) => window.browser.flows[w](i.slice(0, -1), ...more), [what, id, a]);
  const [coasys, elm, garden] = [await named('Coasys'), await named('Elm Road tools'), await named('Garden group')];
  await page.mouse.move(720, 800);
  await page.waitForTimeout(1800);
  // Looked at, one after the other.
  for (const id of [coasys, elm]) {
    const [x, y] = await box(id);
    await page.mouse.move(x, y, { steps: 30 });
    await page.waitForTimeout(1700);
  }
  await page.mouse.move(640, 640, { steps: 25 });
  await page.waitForTimeout(700);
  // One is behind and gets what is new; then somebody writes, then I do.
  const state = (id, word) => page.evaluate(([i, tree]) => window.browser.world.hold(i, tree), [id.slice(0, -1), placesFor(9).find((x) => `${x.id}|` === id).tree.replace(/SYNC [\w-]+/, `SYNC ${word}`)]);
  await state(coasys, 'coming');
  await page.waitForTimeout(3600);
  await state(coasys, 'in-order');
  await page.waitForTimeout(1500);
  const on = who.find(([id]) => id === elm)?.[1][0];
  for (let i = 0; i < 3; i++) await flows('passed', elm, on), await page.waitForTimeout(600);
  await page.waitForTimeout(1300);
  await flows('passed', garden);
  await page.waitForTimeout(700);
  await flows('passed', garden);
  await page.waitForTimeout(2200);
  const video = page.video();
  await page.context().close();
  copyFileSync(await video.path(), `${out}/film.webm`);
  rmSync(dir, { recursive: true });
}
await browser.close();
