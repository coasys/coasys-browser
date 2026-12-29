/**
 * The home as a landscape, over places that are only trees: where they stand with 3, 12 and 40 of them on three windows, what
 * a drag moves, the question at the line, the card, keys, the way in and out, both looks. The page has to be served:
 * `scripts/serve.sh`. Sharing itself needs an executor: `check-share.mjs`.
 *
 *   PORT=… node scripts/check-home.mjs [folder for pictures]
 */
import { put } from './home-places.mjs';
import { counter, launch, person, poll, toMe } from './lib.mjs';
import { written } from './written.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const SIZES = { d: { width: 1440, height: 900 }, xl: { width: 2560, height: 1440 }, m: { width: 390, height: 844 } };
const open = async (size, colorScheme, name, more = {}) => {
  const context = await browser.newContext({ viewport: size, colorScheme, ...more });
  await context.addInitScript((l) => localStorage.setItem('look', l), `glow-${colorScheme}`);
  return person(context, { shots, name, shut: true });
};

/** Every place as it is on the screen: its ring, the box with what is written under it, its side. */
const seen = (page) => page.evaluate(() => {
  const { world, plane } = window.browser;
  return world.land.stays.map((p) => {
    const f = plane.element(['home', p.id]);
    const o = f.querySelector('.disc').getBoundingClientRect();
    const t = [...f.querySelector('.under-it').children].map((e) => e.getBoundingClientRect());
    return { id: p.id, side: p.side, name: f.querySelector('.under-it b').textContent, x: o.x + o.width / 2, y: o.y + o.height / 2, d: o.width, left: Math.min(o.x, ...t.map((r) => r.x)), right: Math.max(o.right, ...t.map((r) => r.right)), top: o.y, bottom: Math.max(o.bottom, ...t.map((r) => r.bottom)), pending: f.hasAttribute('data-pending') };
  });
});
const over = (a, b) => Math.min(a.right - b.left, b.right - a.left, a.bottom - b.top, b.bottom - a.top);
const lineOf = (page, x) => page.evaluate((x) => { const s = window.browser.world.land.shore; const top = document.querySelector('.landed > svg').getBoundingClientRect().y; return top + s.line - s.bow * (1 - ((x - s.w / 2) / (s.w / 2)) ** 2); }, x);
/** Where all stand, but one. */
const spots = async (page, but) => JSON.stringify((await seen(page)).filter((p) => p.id !== but).map((p) => [p.id, p.x.toFixed(1), p.y.toFixed(1), p.d.toFixed(1)]));
const drag = async (page, id, to, steps = 12, hold) => {
  const p = (await seen(page)).find((x) => x.id === id);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + (to[0] - p.x) / 2, p.y + (to[1] - p.y) / 2, { steps });
  await page.mouse.move(...to, { steps });
  await page.waitForTimeout(60);
  if (hold) await hold();
  await page.mouse.up();
  await page.waitForTimeout(650);
  return p;
};

// ---- the first look: 3, 12 and 40 places, three windows, both looks ----
let texts = 0;
// The six windows beside each other: nothing here counts time.
await Promise.all(Object.entries(SIZES).flatMap(([size, view]) => ['dark', 'light'].map(async (scheme) => { for (const n of [0, 3, 12, 40]) {
  const p = await open(view, scheme, `home-${size}-${n}-${scheme}-`);
  if (n) await put(p.page, n);
  await p.settle(700);
  const all = await seen(p.page);
  const hits = all.flatMap((a, i) => all.slice(i + 1).filter((b) => over(a, b) > 1.5).map((b) => `${a.name} / ${b.name}`));
  const wrong = [];
  for (const a of all) { const [l, r] = [await lineOf(p.page, a.left), await lineOf(p.page, a.right)]; if (a.side === 'mine' ? a.top < Math.max(l, r) : a.bottom > Math.min(l, r)) wrong.push(a.name); }
  const buttons = await p.page.evaluate(() => [...document.querySelectorAll('.land-words button, .land-words .side')].map((e) => { const r = e.getBoundingClientRect(); return { name: e.textContent, left: r.x, right: r.right, top: r.y, bottom: r.bottom }; }));
  const covered = all.flatMap((a) => buttons.filter((b) => over(a, b) > 1).map((b) => `${a.name} / ${b.name}`));
  const w = await written(p.page);
  texts += w.length;
  const small = w.filter((t) => t.size < 10.9);
  const pale = w.filter((t) => !t.off && t.contrast < (t.size >= 24 ? 3 : 4.5));
  ok(`${size}, ${scheme}, ${n} places: each on its side, none over another or over a button, all to be read`, all.length === n + 1 && !hits.length && !wrong.length && !covered.length && !small.length && !pale.length, { hits, wrong, covered, small: small.slice(0, 3), pale: pale.slice(0, 3) });
  await p.shot('0');
  if (!n) ok(`${size}, ${scheme}: with nothing here it says how one comes in, once`, /You need a Coasys ID/.test(await p.page.locator('.land-words').innerText()) && (await p.page.locator('.land-words .fill').allInnerTexts()).join() === 'Continue with Coasys ID');
  ok(`${size}, ${scheme}, ${n}: no errors`, !p.errors.length, p.errors);
  await p.page.context().close();
} })));
console.log(`     ${texts} texts measured`);

const p = await open(SIZES.d, 'dark', 'home-use-');
const { page } = p;
await put(page, 12);
await p.settle(700);
const id = async (name) => (await seen(page)).find((x) => x.name === name).id;

// ---- who is in it, on the ground below: the circle rises when one looks at it ----
{
const look = (name) => page.evaluate((n) => {
  const { world, plane } = window.browser;
  const f = plane.element(['home', world.land.stays.find((s) => world.seen(s.id).name === n).id]);
  const r = (q) => { const e = f.querySelector(q); if (!e) return undefined; const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, top: b.top, bottom: b.bottom, w: b.width }; };
  const dots = [...f.querySelectorAll('.ring > .dot')].filter((e) => getComputedStyle(e).opacity > 0.3);
  return { orb: r('.orb'), sign: r('.how-mid'), name: r('.under-it b'), faces: dots.filter((e) => !e.classList.contains('more')).length, on: dots.filter((e) => e.hasAttribute('data-on')).length, more: f.querySelector('.ring > .more')?.textContent ?? '', way: f.querySelector('.ring')?.dataset.way };
}, name);
const all12 = (n) => spots(page, n);
await page.mouse.move(720, 830);
await page.waitForTimeout(500);
const low = await look('Coasys');
const stood = await all12('');
ok('at rest the circle hangs over its ring, seven stand there at most, and the sign is in front, big enough to be told', low.faces === 7 && low.sign.w >= 21 && low.sign.bottom > low.orb.bottom + 8 && low.sign.w > low.orb.w * 0.3, low);
ok('its name is below the ring and not on it', low.name.top >= low.sign.bottom - 1, low);
const disc = (await seen(page)).find((x) => x.name === 'Coasys');
await page.mouse.move(disc.x, disc.y);
await page.waitForTimeout(500);
const high = await look('Coasys');
ok('looked at, it rises, twelve are there and the number of the rest', high.orb.y < low.orb.y - low.orb.w * 0.3 && high.faces === 12 && high.more === '+5', high);
ok('its name stays, and nothing else moves away under the pointer', Math.abs(high.name.top - low.name.top) < 0.6 && (await all12('')) === stood, [low.name, high.name]);
await p.shot('risen');
await page.mouse.move(720, 830);
await page.waitForTimeout(500);
const again0 = await look('Coasys');
ok('away, it sinks again', Math.abs(again0.orb.y - low.orb.y) < 0.6 && again0.faces === 7, again0);
await page.evaluate(() => { const { world, plane } = window.browser; plane.element(['home', world.land.stays.find((s) => world.seen(s.id).name === 'Coasys').id]).querySelector('.orb').focus(); });
await page.waitForTimeout(500);
ok('by the keys it rises too', (await look('Coasys')).orb.y < low.orb.y - low.orb.w * 0.3);
await page.evaluate(() => document.activeElement.blur());
await page.waitForTimeout(400);
ok('each way has its own sign', (await look('Elm Road tools')).way === 'holochain' && (await look('Garden group')).way === 'server' && (await look('Melbourne makers')).way === 'unknown');
const lights = () => page.evaluate(() => [...document.querySelectorAll('.onland:has(> .ring)')].find((e) => e.querySelector('.under-it b').textContent === 'Coasys').querySelectorAll('.beat').length);
ok('nothing moves in step', (await lights()) === 0);
await page.evaluate(() => { const { world, flows } = window.browser; const id = world.land.stays.find((s) => world.seen(s.id).name === 'Coasys').id; flows.passed(id.slice(0, -1), 'did:x:mira'); });
ok('something comes: lights run', await poll(async () => (await lights()) > 0, 900));
ok('and are over by themselves', await poll(async () => (await lights()) === 0, 4000));
}

{
  const q = await open(SIZES.d, 'dark', 'home-quiet-', { reducedMotion: 'reduce' });
  await put(q.page, 12);
  await q.settle(700);
  const it = await q.page.evaluate(() => { const all = [...document.querySelectorAll('.onland:has(> .ring)')]; const f = all.find((e) => e.querySelector('.under-it b').textContent === 'Coasys'); const y = f.querySelector('.orb').getBoundingClientRect(); return { still: all.every((e) => e.querySelector('.ring').hasAttribute('data-still')), faces: f.querySelectorAll('.ring > .dot:not(.more)').length, orb: y.bottom, back: Math.min(...[...f.querySelectorAll('.ring > .dot')].map((e) => e.getBoundingClientRect().top)), front: f.querySelector('.how-mid').getBoundingClientRect().bottom, name: f.querySelector('.under-it b').getBoundingClientRect().top }; });
  ok('with reduced motion the ring stands open below the circle, and nothing lies on anything', it.still && it.faces === 12 && it.back >= it.orb - 3 && it.name >= it.front, it);
  const all = await seen(q.page);
  ok('also there none is over another', !all.flatMap((a, i) => all.slice(i + 1).filter((b) => over(a, b) > 1.5)).length);
  await q.page.evaluate(() => { const { world, flows } = window.browser; flows.passed(world.land.stays.find((s) => s.side === 'out').id.slice(0, -1), 'did:x:mira'); });
  await q.page.waitForTimeout(200);
  ok('and no light runs', (await q.page.evaluate(() => document.querySelectorAll('.beat').length)) === 0);
  await q.shot('0');
  await q.page.context().close();
}

// ---- moving ----
const book = await id('Book circle');
let others = await spots(page, book);
const was = (await seen(page)).find((x) => x.id === book);
let during = '';
await drag(page, book, [was.x - 90, 170], 14, async () => { during = await spots(page, book); await p.shot('drag'); });
let now = (await seen(page)).find((x) => x.id === book);
ok('pushed back it is smaller, and nobody else moved, not on the way and not after', now.d < was.d * 0.7 && now.y < was.y - 100 && during === others && (await spots(page, book)) === others, [was, now]);
await page.reload();
await p.settle(500);
await put(page, 12);
await p.settle(700);
const again = (await seen(page)).find((x) => x.id === book);
ok('it stands there the next time, and so do the others', Math.hypot(again.x - now.x, again.y - now.y) < 1.5 && (await spots(page, book)) === others, [again, now]);
const roof = (await seen(page)).find((x) => x.name === 'Choir');
others = await spots(page, book);
await drag(page, book, [roof.x + 6, roof.y - 4]);
now = await seen(page);
const me = now.find((x) => x.id === book);
ok('dropped onto another it goes aside, and the other stays', (await spots(page, book)) === others && now.every((b) => b.id === book || over(me, b) <= 1.5) && Math.hypot(me.x - roof.x, me.y - roof.y) < 260, me);
await p.shot('aside');

// ---- the line ----
const dialog = page.locator('dialog.land-question');
const drafts = await id('Drafts');
others = await spots(page, '');
const line = await lineOf(page, 300);
let at = await drag(page, drafts, [300, line + 4]);
ok('the line has a lip: at it a place stops, and nothing is asked', (await dialog.count()) === 0 && (await seen(page)).find((x) => x.id === drafts).top > line - 1);
at = (await seen(page)).find((x) => x.id === drafts);
others = await spots(page, '');
let tag = '';
await drag(page, drafts, [330, line - 190], 12, async () => { tag = await page.locator('.land-tag').innerText(); await p.shot('over'); });
ok('over the line it says before one lets go that the browser asks', tag === 'Let go: the browser asks before anything is shared', tag);
ok('let go, the browser asks', (await dialog.count()) === 1 && /“Drafts” can not be shared from here/.test(await dialog.innerText()), await dialog.innerText().catch(() => ''));
ok('until then it is still only mine, and is drawn as asked about', (await seen(page)).find((x) => x.id === drafts).pending && (await page.evaluate((i) => window.browser.world.seen(i).kind, drafts)) === 'private');
await p.shot('asks');
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
ok('"No" puts it back exactly where it was', (await spots(page, '')) === others && (await dialog.count()) === 0, [others.slice(0, 200), (await spots(page, '')).slice(0, 200)]);
const coasys = await id('Coasys');
others = await spots(page, '');
await drag(page, coasys, [1180, line + 180]);
ok('a shared place can not become only mine, and it says why', /can not become only yours/.test(await dialog.innerText()) && /people have it on their hosts/.test(await dialog.innerText()), await dialog.innerText());
await p.shot('back');
await page.locator('[data-back]').click();
await page.waitForTimeout(700);
// It glides back: on a busy machine that takes longer.
ok('put back, exactly', await poll(async () => (await spots(page, '')) === others, 4000));
await drag(page, coasys, [1180, line + 180]);
await page.locator('dialog.land-question .fill').click();
await page.waitForTimeout(700);
ok('or kept close: in front of the line', await (async () => { const c = (await seen(page)).find((x) => x.id === coasys); return c.bottom < (await lineOf(page, c.x)) && c.bottom > (await lineOf(page, c.x)) - 90; })(), (await seen(page)).find((x) => x.id === coasys));

// ---- the card ----
const garden = (await seen(page)).find((x) => x.name === 'Garden group');
await page.mouse.click(garden.x, garden.y);
await page.waitForTimeout(250);
const card = page.locator('.land-card');
ok('pressed once a place is lit, and its card says what is known', /shared · 2 people/i.test(await card.innerText()) && /A call is open · Mira, Tomas, Jo/.test(await card.innerText()) && /In order/.test(await card.innerText()), await card.innerText());
await p.shot('lit');
const covers = [];
for (const place of await seen(page)) {
  await page.evaluate((i) => { window.browser.home.light(undefined); window.browser.home.light(i); }, place.id);
  await page.waitForTimeout(30);
  const c = await page.evaluate(() => { const r = document.querySelector('.land-card').getBoundingClientRect(); return { left: r.x, right: r.right, top: r.y, bottom: r.bottom, in: r.x >= 0 && r.right <= innerWidth && r.y >= 60 && r.bottom <= innerHeight }; });
  if (over(place, c) > 0 || !c.in) covers.push([place.name, over(place, c), c]);
}
ok('the card never lies over the place it is of, and is whole on the screen', !covers.length, covers);
await page.evaluate((i) => window.browser.home.light(i), garden.id);
others = await spots(page, garden.id);
const before = (await seen(page)).find((x) => x.id === garden.id);
await card.locator('button', { hasText: 'Further' }).click();
await page.waitForTimeout(650);
const after = (await seen(page)).find((x) => x.id === garden.id);
ok('without a drag: "Further" on the card', after.d < before.d && (await spots(page, garden.id)) === others, [before.d, after.d]);

// ---- keys ----
await page.evaluate(() => window.browser.home.light(undefined));
await page.keyboard.press('Tab');
await page.evaluate((i) => window.browser.plane.element(['home', i]).querySelector('.orb').focus(), garden.id);
const focus = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent);
ok('a place has a name for who can not see it', /^Garden group, shared · 2 people, a call is open$/.test(await focus()), await focus());
await page.keyboard.press('ArrowRight');
const next = await focus();
ok('arrows go from place to place', next && !/^Garden group/.test(next), next);
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
ok('Enter lights it, and the first button has the focus', (await card.isVisible()) && (await focus()) === 'Open', await focus());
await page.keyboard.press('Escape');
ok('Esc shuts the card and goes back to the place', !(await card.isVisible()) && (await focus()) === next);

// ---- in and out ----
const elm = (await seen(page)).find((x) => x.name === 'Elm Road tools');
await page.mouse.click(elm.x, elm.y);
await page.waitForTimeout(200);
const frames = [];
await page.exposeFunction('note', (f) => frames.push(f));
await page.evaluate(() => { const t0 = performance.now(); const f = () => { const l = document.querySelector('.landed'); window.note([l.style.visibility === 'hidden' ? 0 : Number(l.style.opacity || 1), new DOMMatrix(l.style.transform).a]); if (performance.now() - t0 < 700) requestAnimationFrame(f); }; f(); });
await page.mouse.click(elm.x, elm.y);
await p.settle(500);
ok('pressed again it opens', (await p.at()) === `${elm.id}|` || (await p.at()) === elm.id, await p.at());
ok('on the way the land comes nearer and gives way, in steps', frames.some(([o]) => o > 0.2 && o < 0.9) && frames.at(-1)[0] === 0, frames.map((f) => f[0].toFixed(2)).join());
await p.shot('inside');
others = null;
await page.keyboard.press('Escape');
await p.settle(500);
ok('and is there again outside, with all where they were', (await p.at()) === 'home' && (await page.evaluate(() => { const l = document.querySelector('.landed'); return getComputedStyle(l).opacity === '1' && getComputedStyle(l).visibility === 'visible' && new DOMMatrix(l.style.transform).a === 1; })) && Math.hypot((await seen(page)).find((x) => x.id === elm.id).x - elm.x, 0) < 1);

await toMe(page);
ok('what is in the bar is for the bar', await page.locator('dialog.layer[open]').isVisible());
await page.locator('.layer[open] .layer-x').click();

// ---- the node, and what it offers ----
ok('a new place is what the node offers, on its side of the line', (await page.locator('.land-words [data-make]').allInnerTexts()).join() === 'New place' && (await page.locator('.my-dev').innerText()) === 'This computer\nConnected', await page.locator('.land-words').innerText());
await page.locator('.land-words [data-make]').click();
await page.locator('.land-ask textarea').fill('Made here');
await p.shot('making');
await page.keyboard.press('Escape');
ok('Esc makes none', (await page.locator('.land-ask').count()) === 0);
ok('no errors in the page', !p.errors.length, p.errors);

const host = await open(SIZES.d, 'light', 'home-host-');
await put(host.page, 12, 'https://host.example');
await host.settle(600);
await host.page.evaluate(() => window.browser.home.light(window.browser.world.land.stays.find((s) => s.side === 'mine').id));
ok('a node at a host: the device beside me and the card say where it is kept', /^host\.example/.test(await host.page.locator('.my-dev').innerText()) && /On your host, which is kept at host\.example\. Not shared with anybody\./.test(await host.page.locator('.land-card').innerText()), await host.page.locator('.land-card').innerText());
await host.shot('lit');

// ---- how smooth ----
const many = await open(SIZES.d, 'dark', 'home-many-');
await put(many.page, 40);
await many.settle(900);
const rate = async (page, run) => { await page.evaluate(() => { window.ticks = []; let last = 0; window.run = true; const f = (t) => { if (last) window.ticks.push(t - last); last = t; if (window.run) requestAnimationFrame(f); }; requestAnimationFrame(f); }); await run(); return page.evaluate(() => { window.run = false; const t = [...window.ticks].sort((a, b) => a - b); return { n: t.length, median: t[t.length >> 1], p95: t[Math.floor(t.length * 0.95)] }; }); };
const one = (await seen(many.page)).find((x) => x.side === 'out');
await many.page.mouse.move(one.x, one.y);
await many.page.mouse.down();
const pull = await rate(many.page, async () => { for (let i = 0; i < 90; i++) { await many.page.mouse.move(one.x + 400 * Math.sin(i / 14), one.y - 120 - 110 * Math.cos(i / 9)); await many.page.waitForTimeout(8); } });
await many.page.mouse.up();
await many.settle(700);
// The way itself, frame by frame. What is made at its two ends is told, and not judged: it hangs on what else the machine does.
const way = await many.page.evaluate(async () => {
  const { plane, motions, world } = window.browser;
  motions.length = 0;
  for (let i = 0; i < 3; i++) for (const to of [['home', world.land.stays[3].id], ['home']]) { await plane.go(to); await new Promise((r) => setTimeout(r, 700)); }
  const all = motions.flatMap((m) => m.frames.slice(2)).sort((a, b) => a - b);
  return { n: all.length, median: all[all.length >> 1], p95: all[Math.floor(all.length * 0.95)], ends: Math.max(...motions.flatMap((m) => [...m.frames.slice(0, 2), ...m.after])) };
});
console.log(`     40 places: a drag ${pull.median.toFixed(1)} ms a frame (95 %: ${pull.p95.toFixed(1)}), in and out ${way.median.toFixed(1)} (${way.p95.toFixed(1)}), at the ends ${way.ends.toFixed(0)} at most`);
ok('40 places: 60 frames a second while one is dragged, and on the way in and out', pull.median < 17 && pull.p95 < 18 && way.median < 17 && way.p95 < 34, [pull, way]);

// ---- the window becomes another one ----
const turned = await open(SIZES.d, 'dark', 'home-turned-');
await put(turned.page, 12);
await turned.settle(600);
const atFirst = await spots(turned.page, '');
for (const size of [{ width: 1100, height: 640 }, { width: 700, height: 900 }, { width: 390, height: 844 }, { width: 1920, height: 1080 }, SIZES.d]) {
  await turned.page.setViewportSize(size);
  await turned.settle(700);
  const wrong = [];
  const here = await seen(turned.page);
  for (const [i, x] of here.entries()) for (const y of here.slice(i + 1)) if (over(x, y) > 15) wrong.push([x.name, 'on', y.name]);
  for (const a of here) {
    // The curve as it is drawn, not as it was worked out.
    const y = await turned.page.evaluate((x) => { const l = document.querySelector('.landed > svg .line'); const m = l.getScreenCTM(); let best = 0; let far = 1e9; const n = l.getTotalLength(); for (let i = 0; i <= 300; i++) { const p = l.getPointAtLength((n * i) / 300).matrixTransform(m); if (Math.abs(p.x - x) < far) [far, best] = [Math.abs(p.x - x), p.y]; } return best; }, a.x);
    if (a.side === 'mine' ? a.top < y : a.bottom > y + 1) wrong.push([a.name, Math.round(a.top), Math.round(a.bottom), Math.round(y)]);
    if (a.left < 0 || a.right > size.width) wrong.push([a.name, 'out of the window']);
  }
  await turned.shot(`${size.width}`);
  ok(`the window becomes ${size.width} by ${size.height}: each place is on its side of the line that is drawn`, !wrong.length, wrong);
}

ok('and in the first window again all stand where they stood', (await spots(turned.page, '')) === atFirst);
await turned.page.setViewportSize({ width: 1100, height: 640 });
await turned.settle(700);
// In a low window most of what is shared is above it: one scrolls there first.
await turned.page.mouse.move(550, 500);
await turned.page.mouse.wheel(0, -170);
await turned.settle(500);
const aside = await seen(turned.page);
// With the ring below each there is not room beside every one: the first that has some.
let went = false;
let same = true;
let one2;
let rest2;
for (one2 of aside.filter((x) => x.side === 'out' && x.top > 70 && x.name !== 'Examples').slice(0, 6)) {
  rest2 = await spots(turned.page, one2.id);
  await drag(turned.page, one2.id, [one2.x + (one2.x < 550 ? 150 : -150), one2.y + 10]);
  same &&= await poll(async () => (await spots(turned.page, one2.id)) === rest2, 3000);
  if ((went = Math.abs((await seen(turned.page)).find((x) => x.id === one2.id).x - one2.x) > 8)) break;
}
ok('in a window they were not chosen in, moving one moves no other', went && same, [went, same]);
await turned.page.reload();
await turned.settle(500);
await put(turned.page, 12);
await turned.settle(700);
await turned.page.mouse.move(550, 500);
await turned.page.mouse.wheel(0, -170);
await turned.settle(500);
ok('and so it is the next time', await poll(async () => (await spots(turned.page, one2.id)) === rest2, 3000));

// ---- a phone ----
const m = await open(SIZES.m, 'dark', 'home-phone-', { hasTouch: true, isMobile: true });
await put(m.page, 40);
await m.settle(700);
const cdp = await m.page.context().newCDPSession(m.page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const first = await seen(m.page);
await touch('touchStart', 200, 300);
for (let i = 1; i <= 12; i++) await touch('touchMove', 200, 300 + i * 30);
await touch('touchEnd');
await m.page.waitForTimeout(400);
const far = await seen(m.page);
ok('phone: a finger moves the land, also where it began on a place, and no place is moved', far[1].y - first[1].y > 250 && JSON.stringify(far.map((x, i) => Math.round(x.y - first[i].y))) === JSON.stringify(far.map(() => Math.round(far[1].y - first[1].y))), [first[1].y, far[1].y]);
await m.shot('far');
await touch('touchStart', 200, 700);
for (let i = 1; i <= 12; i++) await touch('touchMove', 200, 700 - i * 45);
await touch('touchEnd');
await m.page.waitForTimeout(300);
const home = (await seen(m.page)).find((x) => x.side === 'mine' && x.y < 700);
await touch('touchStart', home.x, home.y);
await m.page.waitForTimeout(330);
for (let i = 1; i <= 10; i++) await touch('touchMove', home.x + i * 9, home.y + i * 6);
await m.page.waitForTimeout(60);
const inHand = (await seen(m.page)).find((x) => x.id === home.id);
await touch('touchEnd');
await m.page.waitForTimeout(700);
const put2 = (await seen(m.page)).find((x) => x.id === home.id);
ok('phone: a finger that rests on a place takes it', Math.hypot(inHand.x - home.x, inHand.y - home.y) > 80, [home, inHand]);
await m.page.touchscreen.tap(put2.x, put2.y);
await m.page.waitForTimeout(300);
ok('phone: a tap lights it, the card is at the bottom, and Open opens it', await m.page.locator('.land-card').isVisible());
await m.shot('lit');
await m.page.locator('.land-card [data-go]').tap();
await m.settle(500);
ok('phone: one is in it', (await m.at()) === put2.id, await m.at());
const tiny = await open({ width: 380, height: 500 }, 'dark', 'home-tiny-');
await put(tiny.page, 3);
await tiny.settle(700);
const low = (await seen(tiny.page)).find((x) => x.side === 'mine');
await tiny.page.mouse.dblclick(low.x, low.y);
await tiny.settle(600);
ok('a small window: a double press opens a place, also where its card comes under the pointer', (await tiny.at()) === low.id && !tiny.errors.length, [await tiny.at(), low]);
ok('phone and the others: no errors', ![...m.errors, ...many.errors, ...host.errors].length, [...m.errors, ...many.errors, ...host.errors]);
await browser.close();
end();
