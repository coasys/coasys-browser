/**
 * On a map, and while it only makes room for something beside it, there is the map alone: nothing of the level above, and no picture
 * without the map. Looked at after each picture is painted, with the outline, the talk, a panel, another size of the window, all of that
 * pressed again while it still moves, and flights that somebody takes the camera out of. On the way in and out what is around comes as ever.
 *
 *   PORT=… node scripts/check-still.mjs [folder for pictures]
 */
import { counter, launch, person } from './lib.mjs';
if (!process.env.PORT) throw new Error('PORT says where the page is');
const { ok, end } = counter();
const browser = await launch();
/** Every picture while `window.watch` runs: what of the plane is seen, and whether the map is. */
const EYES = () => {
  const small = document.createElement('canvas');
  [small.width, small.height] = [72, 45];
  const ctx = small.getContext('2d', { willReadFrequently: true });
  const seen = (e) => { let o = 1; for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if ((x === e && s.visibility === 'hidden') || s.display === 'none') return 0; o *= Number(s.opacity); } return o; };
  const look = () => {
    const { plane, map } = window.browser;
    const canvas = document.querySelector('canvas.map');
    ctx.clearRect(0, 0, 72, 45);
    if (canvas.width) ctx.drawImage(canvas, 0, 0, 72, 45);
    const ink = ctx.getImageData(0, 0, 72, 45).data.reduce((n, v, i) => n + Number(i % 4 === 3 && v > 3), 0);
    const around = [...document.querySelectorAll('.plane > .frame > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.right > 0 && r.bottom > 0 && r.x < innerWidth && r.y < innerHeight && seen(e) > 0.02; }).map((e) => `${e.parentElement.dataset.path.split('/').at(-1)} ${e.className} ${seen(e).toFixed(2)}`);
    return { blank: ink < 3, drawn: map.level?.path.at(-1), at: plane.current, moving: plane.moving, k: plane.seen(plane.currentPath).k, around, stuck: !plane.moving && plane.el.classList.contains('moving') };
  };
  let log;
  // A message is heard after the picture is painted, and not before it as the frame is.
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => log?.push(look());
  const each = () => { if (log) port2.postMessage(0); requestAnimationFrame(each); };
  requestAnimationFrame(each);
  window.watch = () => void (log = []);
  window.watched = () => { const all = log; log = undefined; return all; };
};
const BUTTON = { outline: '.bar [data-here]', talk: '.bar [data-talk]', about: '.bar [data-about]' };

async function over(space, width, height) {
  const name = `${space} ${width}x${height}`;
  const p = await person(await browser.newContext({ viewport: { width, height } }), { one: true, shut: true, strip: true, shots: process.argv[2], name: `${space}-${width}-` });
  const { page } = p;
  const L = `${space}|`;
  await page.evaluate(EYES);
  await p.go(L);
  await p.settle(700);
  const press = (what) => page.locator(BUTTON[what]).first().click();
  const see = async (act, ms = 750) => { await page.evaluate(() => window.watch()); await act(); await page.waitForTimeout(ms); return page.evaluate(() => window.watched()); };
  /** The map alone in each of them; `moves`: and it did make room. */
  const alone = async (what, act, moves = true, ms) => {
    const all = await see(act, ms);
    const bad = all.filter((s) => s.blank || s.around.length || s.drawn !== s.at || s.stuck);
    ok(`${name}: ${what}: the map alone, in every picture`, all.length > 15 && !bad.length && (!moves || new Set(all.map((s) => s.k.toFixed(3))).size > 3), [`${bad.length} of ${all.length}`, bad[0], bad.at(-1)]);
    await p.shot(what.replace(/\W+/g, '-'));
  };
  const has = (what) => page.locator(BUTTON[what]).count();
  await alone('the outline', () => press('outline'));
  await alone('the outline goes', () => press('outline'));
  if (await has('talk')) {
    // Over the line at the bottom it takes no room from the map. Pinned at the side it does.
    await alone('the talk', () => press('talk'), false);
    await alone('the talk goes', () => press('talk'), false);
    await page.evaluate(() => localStorage.setItem('ask-pin', 'yes'));
    await alone('the talk at the side', () => press('talk'));
    await alone('and that goes too', () => press('talk'));
    await page.evaluate(() => localStorage.setItem('ask-pin', 'no'));
  }
  await alone('what there is to know about the place', () => press('about'));
  await alone('and the outline too', () => press('outline'));
  await alone('and that goes', () => press('outline'));
  await alone('and the other one', () => press('about'));
  const quick = (n, wait) => page.evaluate(async ([sel, n, wait]) => { for (let i = 0; i < n; i++) { document.querySelector(sel).click(); await new Promise((r) => setTimeout(r, wait)); } }, [BUTTON.outline, n, wait]);
  const rests = () => page.evaluate(() => { const { plane } = window.browser; return [plane.seen(plane.currentPath).k, plane.rest]; });
  await alone('on and off again while it moves', () => quick(7, 90));
  const on = await rests();
  await alone('and an odd time more', () => quick(3, 60));
  const off = await rests();
  ok(`${name}: and it rests where there is room for it`, on[0] < off[0] - 0.05 && [on, off].every(([k, rest]) => Math.abs(k - rest) < 0.01), [on, off]);
  const one = await page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return m.things[m.tops.find((i) => m.below[i]) ?? m.tops[0]].id; });
  await alone('the panel of a chosen thing', () => page.evaluate((i) => window.browser.map.choose(i), one), true, 1000);
  await alone('with the outline', () => press('outline'));
  await alone('and without', () => press('outline'));
  await alone('no panel', () => page.keyboard.press('Escape'), true, 1000);
  const size = (w, h) => page.setViewportSize({ width: w, height: h });
  await alone('another size of the window', async () => { for (const d of [60, 140, 20, 0]) await size(width - d, height - d / 2), await page.waitForTimeout(60); }, false);
  await alone('another size while it moves', async () => { await press('outline'); await page.waitForTimeout(90); await size(width - 90, height); });
  await alone('and back', async () => { await press('outline'); await page.waitForTimeout(90); await size(width, height); });

  // ---- right after one has come, and when the camera is taken out of a flight ----
  await page.evaluate((i) => window.browser.plane.enter(i), one);
  await alone('in it, right away', () => press('outline'));
  await page.evaluate(() => window.browser.plane.out());
  await alone('out of it, right away', () => press('outline'));
  await page.mouse.move(width / 2, height / 2);
  // Out of here, and somebody turns the wheel a little: one stays. Then what the camera was on the way to is not on the way any more.
  await page.evaluate(() => { const { plane } = window.browser; void plane.go(plane.currentPath.slice(0, -1)); });
  await page.waitForTimeout(50);
  await page.mouse.wheel(0, -4);
  await p.settle(400);
  ok(`${name}: the wheel takes the camera out of the flight, and one is still there`, (await p.at()) === L && (await page.evaluate(() => !document.querySelector('.frame.bound, .frame.offstage'))), await p.at());
  await alone('the outline after that', () => press('outline'), false);
  await alone('and it goes', () => press('outline'), false);
  // A window of another size does not leave one on the way.
  const went = await page.evaluate(async (i) => { const way = window.browser.plane.enter(i).then(() => 'there'); setTimeout(() => (document.querySelector('.stage').style.right = '40px'), 80); const how = await Promise.race([way, new Promise((r) => setTimeout(() => r('nowhere'), 1500))]); document.querySelector('.stage').style.right = ''; return [how, window.browser.plane.current]; }, one);
  await p.settle(400);
  ok(`${name}: the window gets another size on the way in, and one arrives all the same`, went[0] === 'there' && went[1] === one, went);
  await alone('and there', () => press('outline'));
  await press('outline');
  await p.settle(400);

  // ---- and the way out is still a way out ----
  await page.evaluate(() => window.browser.plane.out());
  await p.settle(400);
  const out = await see(() => page.evaluate(() => window.browser.plane.out()), 300);
  ok(`${name}: on the way out what is around comes into the picture, when the map is smaller`, out.some((s) => s.moving && s.at === L && s.around.length) && !out.some((s) => s.at === L && s.k > 0.81 && s.around.length), out.filter((s) => s.at === L).map((s) => [s.k.toFixed(2), s.around.length]));
  // Not only on a map: the orb of the level itself is not there while it makes room.
  const other = await see(() => press('outline'));
  ok(`${name}: and up there the level's own orb stays away while it makes room`, other.length > 15 && other.every((s) => !s.around.some((a) => /^examples\| (orb|disc|cap|under-it)/.test(a))), other.find((s) => s.around.some((a) => a.startsWith('examples| ')))?.around);
  ok(`${name}: no errors`, !p.errors.length, p.errors);
  await page.context().close();
}
await Promise.all([over('coasys', 1440, 900), over('coasys', 1200, 750), over('hall', 1440, 900), over('notes', 1200, 750)]);
await browser.close();
end();
