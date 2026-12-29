/**
 * A flight never shows the picture of the place one has just left. That picture is the circle in the middle of its map,
 * and the orb or the disc of a frame one is leaving: either may grow to a wall while the camera flies, and the circle may
 * stay a moment after. By press: a call at the side, a search, a link to a thing, from the list to the map, and back and forward.
 * The hall, as it stands. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… node scripts/check-flight.mjs
 */
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const p = await person(await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }), { one: true, shut: true, strip: true });
const { page } = p;
page.setDefaultTimeout(8000);

/** Every frame from now until the next arm: whether the picture one left covers the window. */
const arm = () => page.evaluate(() => {
  const run = (window.__flight = (window.__flight ?? 0) + 1);
  window.__frames = [];
  const t0 = performance.now();
  const canvas = document.querySelector('canvas.map');
  const ctx = canvas.getContext('2d');
  const look = () => {
    if (run !== window.__flight) return;
    const { plane } = window.browser;
    const box = canvas.getBoundingClientRect();
    const dpr = canvas.width / Math.max(1, box.width);
    const fade = Number(getComputedStyle(canvas).opacity) || 0;
    // The place's own circle, at rest, is about a third of the window. The one that slides through grows to fill it.
    const spanOf = (wide, along, at) => {
      const step = Math.max(1, Math.round(dpr));
      let data;
      try {
        data = wide
          ? ctx.getImageData(0, Math.max(0, Math.min(canvas.height - 1, Math.round(at * dpr))), canvas.width, 1).data
          : ctx.getImageData(Math.max(0, Math.min(canvas.width - 1, Math.round(at * dpr))), 0, 1, canvas.height).data;
      } catch { return 0; }
      let run = 0, most = 0;
      for (let i = 0; i < along; i += step) {
        if (data[i * 4 + 3] * fade > 24) { run += step; if (run > most) most = run; }
        else run = 0;
      }
      return most / dpr;
    };
    const span = Math.round(Math.max(spanOf(true, canvas.width, box.height * 0.35), spanOf(true, canvas.width, box.height * 0.5), spanOf(true, canvas.width, box.height * 0.65), spanOf(false, canvas.height, box.width * 0.4), spanOf(false, canvas.height, box.width * 0.5), spanOf(false, canvas.height, box.width * 0.6)));
    const bound = plane.bound;
    const here = plane.currentPath.join('/');
    const dest = (bound ?? plane.currentPath).join('/');
    const deeper = Boolean(bound && bound.length > plane.currentPath.length);
    const old = [];
    for (const el of document.querySelectorAll('.plane > .frame > .disc, .plane > .frame > .orb')) {
      const frame = el.parentElement;
      const path = frame.dataset.path ?? '';
      const ancestor = frame.classList.contains('onland') || frame.classList.contains('behind') || frame.classList.contains('aside');
      const leaving = deeper && path === here;
      if (!(ancestor && path !== dest) && !leaving) continue;
      let seen = 1;
      for (let x = el; x && x !== document.documentElement; x = x.parentElement) {
        const s = getComputedStyle(x);
        if (s.display === 'none' || s.visibility === 'hidden') { seen = 0; break; }
        seen *= Number(s.opacity) || 0;
      }
      const r = el.getBoundingClientRect();
      if (seen > 0.05 && r.width > window.innerWidth * 0.85) old.push({ path, w: Math.round(r.width), seen: Math.round(seen * 100) / 100 });
    }
    window.__frames.push({ t: Math.round(performance.now() - t0), moving: plane.moving, at: plane.current, span, old, wall: span > 500 || old.length > 0 });
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});

/** Press, then keep the frames for the flight and the moment after it. */
const film = async (act, ms = 1100) => {
  await arm();
  await act();
  await page.waitForTimeout(ms);
  const frames = await page.evaluate(() => window.__frames);
  const bad = frames.filter((f) => f.wall);
  return { n: frames.length, flew: frames.filter((f) => f.moving).length, old: bad.length, tape: frames.map((f) => (f.wall ? 'W' : '.')).join(''), bad: bad.slice(0, 3), at: await p.at() };
};

const call = () => page.evaluate(() => document.querySelector('.call-node .call-go').click());

await p.go('hall|');
await p.settle(300);
let seen = await film(call);
ok('a call at the side: on the way in, the picture of the place is never a wall', seen.n > 12 && seen.flew > 5 && !seen.old && seen.at === 'hall|c-1', seen);

await p.go('hall|');
await p.settle(300);
await page.evaluate(() => window.browser.open('outline'));
await page.locator('.outline input').fill('tiles');
await page.waitForTimeout(250);
await page.locator('.outline [role=treeitem]', { hasText: 'tiles' }).first().click();
seen = await film(() => page.keyboard.press('Enter'), 1400);
ok('a search: into the thing it finds, the picture of the place is never a wall', seen.n > 12 && seen.flew > 5 && !seen.old && seen.at === 'hall|t-tiles', seen);

await p.go('hall|', 'hall|t-roof', 'hall|t-tiles');
await p.settle(400);
seen = await film(() => page.locator('.bar [data-trail] button', { hasText: /^The roof before winter$/ }).click());
ok('a link to a thing: the picture of where one was is never a wall', seen.n > 12 && seen.flew > 5 && !seen.old && seen.at === 'hall|t-roof', seen);

await p.go('hall|');
await p.settle(300);
await page.locator('.bar [data-mode=list]').click();
await p.settle(500);
seen = await film(() => page.locator('.bar [data-mode=data]').click(), 900);
ok('from the list to the map: the picture of the place is never a wall', seen.n > 8 && !seen.old && seen.at === 'hall|', seen);

await call();
await p.settle(500);
seen = await film(() => page.locator('.bar [data-went=back]').click());
ok('back: the picture of the place one leaves is never a wall', seen.n > 12 && seen.flew > 5 && !seen.old && seen.at === 'hall|', seen);
seen = await film(() => page.locator('.bar [data-went=forward]').click());
ok('forward: the picture of the place one left is never a wall', seen.n > 12 && seen.flew > 5 && !seen.old && seen.at === 'hall|c-1', seen);

ok('no errors', !p.errors.length, p.errors);
await browser.close();
end();
