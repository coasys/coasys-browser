/**
 * The home with who is in each shared perspective on the ground below it: pictures of it, and a film in which something comes and goes.
 * All of it is made up. PORT=… node scripts/record-shared.mjs <folder> [film]
 */
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { put } from './home-places.mjs';
import { launch, person } from './lib.mjs';
const out = process.argv[2];
const browser = await launch();
const open = async (name, viewport, scheme, n, more = {}) => {
  const context = await browser.newContext({ viewport, colorScheme: scheme, ...more });
  await context.addInitScript((l) => localStorage.setItem('look', l), `glow-${scheme}`);
  const p = await person(context, { shots: out, name, shut: true, one: true, query: 'look=shared' });
  await put(p.page, n);
  await p.settle(900);
  return p;
};
const [D, M] = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
if (process.argv[3] !== 'film') await Promise.all([['desk-dark', D, 'dark', 9], ['desk-light', D, 'light', 9], ['phone-dark', M, 'dark', 9], ['phone-light', M, 'light', 9], ['many-dark', D, 'dark', 40]].map(async ([name, view, scheme, n]) => {
  const p = await open('', view, scheme, n);
  await p.shot(name);
  if (p.errors.length) console.log(name, p.errors.slice(0, 3));
}));
if (process.argv[3]) {
  const dir = mkdtempSync('/tmp/cb-video-');
  const p = await open('film-', D, 'dark', 9, { recordVideo: { dir, size: D } });
  const { page } = p;
  const beat = (id, did) => page.evaluate(([i, d]) => window.browser.home.beat(i, d), [id, did]);
  const who = await page.evaluate(() => window.browser.world.land.stays.filter((s) => s.side === 'out').map((s) => { const p = window.browser.world.seen(s.id); return [s.id, p.faces.filter((f) => f.on).map((f) => f.did)]; }).filter(([, f]) => f.length));
  await page.waitForTimeout(1800);
  for (let i = 0; i < 9; i++) {
    const [id, faces] = who[(i * 2) % who.length];
    await beat(id, i % 4 === 3 ? undefined : faces[i % faces.length]);
    await page.waitForTimeout(i % 3 ? 420 : 1100);
  }
  await page.waitForTimeout(1200);
  // One is taken nearer and further: the ring goes with it.
  const box = async (id) => page.evaluate((i) => { const r = window.browser.plane.element(['home', i]).querySelector('.orb').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
  const [x, y] = await box(who[0][0]);
  await page.mouse.move(x, y, { steps: 15 });
  await page.mouse.down();
  await page.mouse.move(x - 60, Math.max(120, y - 210), { steps: 45 });
  await page.waitForTimeout(300);
  await page.mouse.move(x, y, { steps: 45 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  for (const [id, faces] of who.slice(0, 3)) await beat(id, faces[0]), await page.waitForTimeout(700);
  await page.waitForTimeout(1500);
  const video = page.video();
  await page.context().close();
  copyFileSync(await video.path(), `${out}/film.webm`);
  rmSync(dir, { recursive: true });
}
await browser.close();
