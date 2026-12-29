/**
 * What is mine: I and my device on the line of the home, in the corner of a place, and my side when it comes up. Over places that are
 * only trees, with nobody else and no node. The page has to be served: `scripts/serve.sh`. The parts run beside each other, each on a
 * page of its own; what counts time runs alone, at the end.
 *
 *   PORT=… node scripts/check-land.mjs [folder for pictures]        ONLY=home,corner … runs some of the parts
 */
import { put } from './home-places.mjs';
import { counter, launch, person } from './lib.mjs';
import { written } from './written.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const only = process.env.ONLY?.split(',');
const browser = await launch();
const SIZES = { d: { width: 1440, height: 900 }, xl: { width: 2000, height: 1050 }, low: { width: 1280, height: 600 }, m: { width: 390, height: 844 } };
const HOST = 'https://host.example';
/** A page with so many places on a host, or signed out with none. */
const open = async (size, n, { look = 'dark', at = HOST, ...more } = {}) => {
  const context = await browser.newContext({ viewport: SIZES[size], colorScheme: look, ...more });
  await context.addInitScript((l) => localStorage.setItem('look', l), `glow-${look}`);
  const p = await person(context, { shots, name: `land-${size}-${look}-${n}-`, shut: true });
  if (n) await put(p.page, n, at);
  await p.settle(600);
  return p;
};
const boxOf = (page, q) => page.locator(q).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.x, right: r.right, top: r.y, bottom: r.bottom, x: r.x + r.width / 2, y: r.y + r.height / 2, d: r.width }; });
const over = (a, b) => Math.min(a.right - b.left, b.right - a.left, a.bottom - b.top, b.bottom - a.top);
const parts = {};

// ---- 1: on the line of the home ----
parts.home = async () => {
  await Promise.all(['d', 'xl', 'low', 'm'].flatMap((size) => ['dark', 'light'].map(async (look) => {
    const p = await open(size, 12, { look });
    const { page } = p;
    const tag = `home, ${size}, ${look}`;
    const [me, dev] = [await boxOf(page, '[data-my=me]'), await boxOf(page, '[data-my=device]')];
    const line = await page.evaluate(() => { const s = window.browser.world.land.shore; return document.querySelector('.landed > svg').getBoundingClientRect().y + s.line - s.bow; });
    ok(`${tag}: I stand in the middle of the line, with my device`, Math.abs(me.x - SIZES[size].width / 2) < 2 && Math.abs(me.y - line) < 2 && dev.x > me.x && Math.abs(dev.y - line) < 24, [me, dev, line]);
    const hits = await page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const mine = [...document.querySelectorAll('.my-ring, .my-words:not([data-quiet] *) > *')].map((e) => [e.textContent || e.dataset.my, r(e)]).filter(([, b]) => b.width);
      const rest = [...document.querySelectorAll('.onland .orb, .onland .under-it > *, .land-words button, .land-words .side')].map((e) => [e.textContent || e.getAttribute('aria-label'), r(e)]).filter(([, b]) => b.width);
      return mine.flatMap(([a, x]) => rest.filter(([, y]) => Math.min(x.right - y.left, y.right - x.left, x.bottom - y.top, y.bottom - x.top) > 1).map(([b]) => `${a} / ${b}`));
    });
    ok(`${tag}: no place, word or button lies on us`, !hits.length, hits);
    const said = await page.locator(size === 'm' ? '.my-me' : '.my-dev').innerText();
    ok(`${tag}: the host has its name, and says how it is doing`, /host\.example/.test(said) && /connected/i.test(said), said);
    const w = (await written(page)).filter((t) => t.size < 10.9 || (!t.off && t.contrast < (t.size >= 24 ? 3 : 4.5)));
    ok(`${tag}: all is to be read`, !w.length, w.slice(0, 3));
    await p.shot('home');
    ok(`${tag}: no errors`, !p.errors.length, p.errors);
    await page.context().close();
  })));
};
parts.known = async () => {
  const p = await open('d', 12);
  const { page } = p;
  ok('nothing is made up: without a name I am “Me”, and there is no other device', (await page.locator('.my-me .my-words b').innerText()) === 'Me' && (await page.locator('.my-dev').count()) === 1);
  const place = await page.evaluate(() => window.browser.world.land.stays.find((s) => s.side === 'mine').id);
  const shared = await page.evaluate(() => window.browser.world.land.stays.find((s) => s.side === 'out' && !s.far).id);
  await p.go(place);
  ok('a private place says whose it is and where it is kept', (await page.locator('.horizon b').innerText()) === 'Only me · on host.example', await page.locator('.horizon b').innerText());
  await p.go(shared);
  ok('a shared one says with how many', /^Shared · \d people$/.test(await page.locator('.horizon b').innerText()), await page.locator('.horizon b').innerText());
  await page.evaluate(() => { const { world } = window.browser; world.hold('carrier', 'NODE carrier\n  ADDRESS "http://127.0.0.1:1"\n  ME did:x:me\n'); });
  await p.go(place);
  ok('on this computer it says so', (await page.locator('.horizon b').innerText()) === 'Only me · on this computer', await page.locator('.horizon b').innerText());
  ok('known: no errors', !p.errors.length, p.errors);
  await page.context().close();
};
parts.out = async () => {
  for (const size of ['d', 'm']) {
    const p = await open(size, 0);
    const { page } = p;
    ok(`signed out, ${size}: an empty ring, and no device`, (await page.locator('.my-me[data-empty]').count()) === 1 && !(await page.locator('.my-dev').isVisible()) && !(await page.locator('.my-me .my-words').innerText()).trim());
    const [ring, begin] = [await boxOf(page, '[data-my=me]'), await boxOf(page, '.land-words .none:nth-of-type(2), .land-words .none:last-of-type')];
    ok(`signed out, ${size}: it lies on nothing that is said there`, over(ring, begin) <= 0, [ring, begin]);
    await page.locator('[data-my=me]').click();
    ok(`signed out, ${size}: it leads to how the app looks and to signing in`, (await page.locator('dialog.mine [data-look]').count()) === 3 && (await page.locator('dialog.mine').getByRole('button', { name: 'Connect' }).isVisible()));
    await p.shot('out');
    ok(`signed out, ${size}: no errors`, !p.errors.length, p.errors);
    await page.context().close();
  }
};

const run = Object.entries(parts).filter(([k]) => !only || only.includes(k));
await Promise.all(run.map(([k, f]) => f().catch((e) => ok(`${k}: broke off`, false, String(e.stack).slice(0, 500)))));
await browser.close();
end();
