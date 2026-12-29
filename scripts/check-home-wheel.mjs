/**
 * At home the camera stays: the wheel, a pinch, minus and plus make nothing smaller or bigger. With more places than fit the wheel
 * scrolls the land, and the line, I and my host go with it as one. Out of a place the wheel leads home, and there it stops; a page keeps the wheel.
 * Places that are only trees. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… node scripts/check-home-wheel.mjs [folder for pictures]
 */
import { put } from './home-places.mjs';
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const SIZES = { d: { width: 1440, height: 900 }, low: { width: 1000, height: 560 }, m: { width: 390, height: 844 } };
/** The land, the line under my feet, I, my host and each place, as they are on the screen. */
const seen = (page) => page.evaluate(() => {
  const { plane, world } = window.browser;
  const middle = (e) => { if (!e || !e.checkVisibility({ visibilityProperty: true })) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; };
  const line = document.querySelector('.landed > svg .line');
  const all = line.getTotalLength();
  /** Where the line is at so far from the left: its points are looked through. */
  const m = line.getScreenCTM();
  const at = (x) => { let [lo, hi] = [0, all]; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (line.getPointAtLength(mid).matrixTransform(m).x < x) lo = mid; else hi = mid; } return line.getPointAtLength(lo).matrixTransform(m).y; };
  const [me, dev] = [middle(document.querySelector('[data-my=me]')), middle(document.querySelector('.my-dev:not([hidden]) [data-my=device]'))];
  const land = document.querySelector('.landed').getBoundingClientRect();
  return {
    at: plane.current, k: plane.seen(['home']).k, on: document.documentElement.dataset.my, land: [land.x, land.width], room: world.land.shore.h - world.land.shore.view,
    under: me && me[1] - at(me[0]), beside: dev && innerWidth >= 700 ? dev[1] - at(dev[0]) : 0, line: at(innerWidth / 2), me, dev,
    places: world.land.stays.map((p) => middle(plane.element(['home', p.id])?.querySelector('.orb'))),
  };
});
const same = (a, b, by = 0) => Boolean(a && b) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i] - (i === 1 ? by : 0)) <= 1);
const stands = (s) => Math.abs(s.k - 1) < 0.001 && Math.abs(s.land[0]) <= 1 && (s.on !== 'line' || (Math.abs(s.under) <= 1 && Math.abs(s.beside) <= 1));
const turn = async (p, by, n = 12, x, y) => { const v = p.page.viewportSize(); await p.page.mouse.move(x ?? v.width / 2, y ?? v.height * 0.3); for (let i = 0; i < n; i++) { await p.page.mouse.wheel(0, by); await p.page.waitForTimeout(16); } await p.page.waitForTimeout(260); await p.settle(200); };

await Promise.all(Object.entries(SIZES).map(async ([size, viewport]) => {
  // Signed out, and signed in with so many places.
  for (const n of ['out', 0, 12, 40]) {
    const of = `${size}, ${n === 'out' ? 'signed out' : `${n} places`}`;
    const context = await browser.newContext({ viewport, colorScheme: 'dark' });
    const p = await person(context, { shots, name: `wheel-${size}-${n}-`, shut: true });
    const { page } = p;
    if (n !== 'out') await put(page, n);
    await p.settle(700);
    const first = await seen(page);
    ok(`${of}: at first the line is under my feet`, stands(first), first);
    if (first.room < 1) {
      for (const [what, by, keys] of [['the wheel down', 120], ['the wheel up', -120], ['a pinch out', 60, 1], ['a pinch in', -60, 1]]) {
        if (keys) await page.keyboard.down('Control');
        await turn(p, by);
        if (keys) await page.keyboard.up('Control');
        const s = await seen(page);
        ok(`${of}: ${what} moves nothing`, s.at === 'home' && stands(s) && same(s.me, first.me) && s.places.every((q, i) => same(q, first.places[i])), s);
      }
    } else {
      await turn(p, -120, 6);
      const up = await seen(page);
      const by = up.line - first.line;
      ok(`${of}: the wheel scrolls the land, and all goes with it as one`, by > 20 && stands(up) && (up.on !== 'line' || same(up.me, first.me, by)) && up.places.every((q, i) => same(q, first.places[i], by)), [by, up]);
      await p.shot('up');
      await turn(p, -400, 20);
      const top = await seen(page);
      ok(`${of}: to its end, and no further`, Math.abs(top.line - first.line - first.room) <= 1 && stands(top), [top, first.room]);
      await p.shot('top');
      for (const by of [60, -60]) { await page.keyboard.down('Control'); await turn(p, by); await page.keyboard.up('Control'); ok(`${of}: a pinch ${by > 0 ? 'out' : 'in'} moves nothing there`, same([0, (await seen(page)).line], [0, top.line]) && stands(await seen(page)), await seen(page)); }
      await turn(p, 400, 30);
      const back = await seen(page);
      ok(`${of}: and back, with all where it was`, stands(back) && same(back.me, first.me) && back.places.every((q, i) => same(q, first.places[i])), back);
    }
    // Over a place the wheel was a way in.
    const on = first.places.find((q) => q && q[1] > 80 && q[1] < viewport.height - 20);
    if (on) { await turn(p, -120, 14, on[0], on[1]); const s = await seen(page); ok(`${of}: over a place it leads nowhere either`, s.at === 'home' && stands(s), s); }
    await page.evaluate(() => { window.browser.plane.zoomBy(0.6); return window.browser.plane.look({ x: 0, y: 0, k: 0.5 }); });
    await p.settle(400);
    ok(`${of}: nor do minus and plus, nor a look that was kept`, stands(await seen(page)) && !(await page.evaluate(() => window.browser.plane.eye())), await seen(page));
    await p.shot('after');

    // ---- in a place, and out of it by the wheel ----
    for (const way of n === 'out' ? [['examples|'], ['examples|', 'coasys|']] : n === 12 ? [[await page.evaluate(() => window.browser.world.land.stays.find((s) => s.side === 'mine').id)]] : []) {
      // By the way a press takes: what is held here counts as one of the examples too.
      await page.evaluate((w) => window.browser.plane.go(['home', ...w]), way);
      await p.settle();
      const here = await p.at();
      const cam = () => page.evaluate(() => { const { plane } = window.browser; const s = plane.seen(plane.currentPath); return [s.x, s.y, s.k]; });
      const rest = await cam();
      // Nearer and back: one is where one was.
      await turn(p, -60, 4, viewport.width * 0.5, viewport.height * 0.5);
      await turn(p, 60, 4, viewport.width * 0.5, viewport.height * 0.5);
      ok(`${of}: in ${here} nearer and back one stays`, (await p.at()) === here && (await cam())[2] >= rest[2] * 0.9, [await p.at(), await cam(), rest]);
      await p.shot(`whole-${here.replace(/\W/g, '')}`);
      // One turn leads one level out. A page keeps the wheel for itself.
      if (!(await page.evaluate(() => window.browser.world.hasContent(window.browser.plane.current)))) {
        for (let deep = way.length; deep; deep--) await turn(p, 120, 25, viewport.width * 0.5, viewport.height * 0.5);
        ok(`${of}: the wheel leads out of ${here}, to the home as it was`, (await p.at()) === 'home' && stands(await seen(page)), [await p.at(), await seen(page)]);
        await page.evaluate((w) => window.browser.plane.go(['home', ...w]), way);
        await p.settle();
      }
      await page.keyboard.press('Escape');
      await p.settle(500);
      if (way.length > 1) await page.keyboard.press('Escape'), await p.settle(500);
      ok(`${of}: Esc leads out, to the home as it was`, (await p.at()) === 'home' && stands(await seen(page)), await seen(page));
    }
    ok(`${of}: no errors`, !p.errors.length, p.errors);
    await context.close();
  }
}));
await browser.close();
end();
