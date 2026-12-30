/**
 * The wheel leads out, from a thing to its place and from there home, one level at a time, and stops there: the home in its normal
 * size, and the land where it was. The same by a pinch on a pad, which comes as the wheel with Control. And the picture of the place:
 * its orb is seen on the way in and out, by how big it is, and never as a wall behind the things, whatever turns the wheel.
 * Places that are only trees. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… [WAYS=one] node scripts/check-way-home.mjs [folder for pictures]
 */
import { carrier, placesFor } from './home-places.mjs';
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const PICTURE = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#e33"/><circle cx="100" cy="100" r="60" fill="#ff0"/></svg>').toString('base64')}`;

for (const [size, viewport, n] of [['wide', { width: 2080, height: 1170 }, 12], ['low', { width: 1000, height: 560 }, 40]]) {
  const p = await person(await browser.newContext({ viewport, colorScheme: 'dark' }), { shots, name: `home-${size}-`, shut: true });
  const { page } = p;
  // As a wheel does: its events come at their own pace, whether or not the page has got to the one before.
  const wire = await page.context().newCDPSession(page);
  const list = placesFor(n);
  const it = list.find((x) => x.id === 'ato0');
  it.tree = it.tree.replace('  ME did:x:me', `  ME did:x:me\n  PICTURE "${PICTURE}"`);
  await page.evaluate(([all, node]) => { const { world } = window.browser; world.hold('carrier', node); for (const x of all) world.hold(x.id, x.tree); world.connect(all.map((x) => x.id), ['carrier'], 'carrier|Place'); }, [list, carrier('http://127.0.0.1:1')]);
  await p.settle(900);
  const place = await page.evaluate(() => window.browser.world.land.stays.find((s) => s.id.startsWith('ato0')).id);
  /** The orb of the place on each frame from now on: how wide it is, and how much of it is seen. */
  const watch = () => page.evaluate((id) => {
    const run = (window.run = (window.run ?? 0) + 1);
    window.orbs = [];
    const look = () => {
      const orb = window.browser.plane.element(['home', id])?.querySelector(':scope > .orb');
      if (orb) {
        let seen = 1;
        for (let x = orb; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); seen *= s.visibility === 'hidden' || s.display === 'none' ? 0 : Number(s.opacity); }
        window.orbs.push([Math.round(orb.getBoundingClientRect().width), Math.round(seen * 100) / 100]);
      }
      if (run === window.run) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, place);
  const orbs = () => page.evaluate(() => window.orbs);
  const wall = (all) => all.filter(([w, seen]) => w > viewport.width * 0.85 && seen > 0.05);
  const gone = (all) => all.filter(([w, seen]) => w < viewport.width * 0.3 && seen < 0.95);
  const land = () => page.evaluate(() => { const l = document.querySelector('.landed').getBoundingClientRect(); return [Math.round(l.x), Math.round(l.y), Math.round(l.width)]; });
  const stands = () => page.evaluate(() => { const { plane } = window.browser; return plane.currentPath.length === 1 && !plane.moving && Math.abs(plane.seen(['home']).k - 1) < 0.001; });
  /** One turn of the wheel, without a stop in it. */
  const turn = async (by, ticks, pinch, [x, y] = [0.42, 0.45]) => {
    const sent = [];
    for (let i = 0; i < ticks; i++) sent.push(wire.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: viewport.width * x, y: viewport.height * y, deltaX: 0, deltaY: by, modifiers: pinch ? 2 : 0 })), await new Promise((r) => setTimeout(r, 16));
    await Promise.all(sent);
    await page.waitForTimeout(500);
    await p.settle(300);
  };

  // With many places the land is scrolled before one goes in: it has to be the same afterwards.
  if (n > 12) await turn(-120, 3);
  const before = await land();
  if (n > 12) console.log('     (land, scrolled)', String(before), await page.evaluate(() => { const s = window.browser.world.land.shore; return `${s.h} ${s.view}`; }));

  await watch();
  await page.evaluate((id) => window.browser.plane.go(['home', id]), place);
  await p.settle(900);
  let all = await orbs();
  ok(`${size}: on the way in the picture is there while it is small, and only gets less as it grows`, all.length > 8 && !gone(all).length && all.every((v, i) => !i || v[1] <= all[i - 1][1] + 0.01 || v[0] < all[i - 1][0]), all);
  ok(`${size}: and is never a wall behind the things`, !wall(all.slice(-5)).length && !wall(all).length, wall(all));

  for (const [what, by, pinch] of [['the wheel', -10, false], ['a pinch', -3, true]]) {
    await watch();
    // Over bare ground, so that the camera does not go into anything.
    await turn(by, 2, pinch, [0.93, 0.2]);
    await turn(-by, 1, pinch, [0.93, 0.2]);
    all = await orbs();
    // On the one map for all a small place may take one into what is in it: then its orb is not there at all.
    ok(`${size}: ${what} inside the place does not flash its picture`, !wall(all).length && (await page.evaluate(() => window.browser.plane.currentPath[1])) === place, [await p.at(), wall(all).slice(0, 5)]);
    await p.shot(`inside-${pinch ? 'pinch' : 'wheel'}`);
  }

  for (const [what, by, pinch] of [['the wheel', 120, false], ['a pinch', 30, true]]) {
    await page.evaluate((id) => window.browser.plane.go(['home', id]), place);
    await p.settle(900);
    const thing = `${place}ato0-1`;
    await page.evaluate((way) => window.browser.plane.go(way), ['home', place, thing]);
    await p.settle(900);
    ok(`${size}, ${what}: one is in a thing`, (await p.at()) === thing, await p.at());
    await turn(by, 16, pinch);
    ok(`${size}, ${what}: a turn outwards leads to its place, and no further`, (await p.at()) === place, await p.at());
    await watch();
    // Longer than the way takes: what is left of the turn is for nothing.
    await turn(by, 90, pinch);
    all = await orbs();
    ok(`${size}, ${what}: the next one leads home`, (await p.at()) === 'home', await p.at());
    ok(`${size}, ${what}: and stops there, the home in its normal size and the land where it was`, (await stands()) && String(await land()) === String(before), [await land(), before]);
    ok(`${size}, ${what}: the picture comes back by how small it is, with no wall and nothing missing at the end`, !wall(all).length && !gone(all).length && all.at(-1)?.[1] === 1, [wall(all).slice(0, 5), gone(all).slice(0, 5), all.at(-1)]);
    await turn(by, 10, pinch);
    ok(`${size}, ${what}: and turning on moves nothing bigger or smaller`, await stands(), await p.at());
    await p.shot(`home-${pinch ? 'pinch' : 'wheel'}`);
    // The land goes back to where it was for the next one.
    if (String(await land()) !== String(before)) await turn(-120, 3);
  }
  ok(`${size}: no errors`, !p.errors.length, p.errors);
  await p.page.context().close();
}
await browser.close();
end();
