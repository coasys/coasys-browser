/**
 * One way to look at what is in a space: it opens as the map of all of it, whatever kinds there are, and there is no level for a kind.
 * Map and List at the top. Back and forward bring back where one was: the place, the map or the list, the camera, what was chosen.
 * Things are made and changed there. With AD4M_WORLD (`world-write.mjs`) on a node too.
 *
 *   PORT=… [AD4M_WORLD=…] node scripts/check-one-way.mjs [folder for pictures]
 */
import { existsSync, readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf, uuidOf, waysOf } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const open = async (more = {}, [width, height] = [1440, 900]) => person(await browser.newContext({ viewport: { width, height }, permissions: ['camera', 'microphone'] }), { one: true, shut: true, strip: true, shots: process.argv[2], ...more });
const p = await open();
const { page } = p;
const map = () => page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return m && { at: plane.current, path: plane.currentPath.length, n: m.things.length, names: m.things.map((x) => x.name), ids: m.things.map((x) => x.id), tops: m.tops.map((i) => m.things[i].name), below: [...m.below], guess: m.guess, words: m.named.filter((x) => x.drawn).map((x) => x.word), lies: m.x.reduce((k, _, i) => k + [...m.x.keys()].slice(0, i).filter((j) => Math.hypot(m.x[i] - m.x[j], m.y[i] - m.y[j]) < m.r[i] + m.r[j] - 1e-9).length, 0) }; });
const modes = () => waysOf(page).then((l) => l.map((w) => w.says));

// ---- every space opens as its map ----
for (const [id, name, n, guess] of [['hall|', 'the hall', 11, undefined], ['notes|', 'notes', 6, undefined], ['shelf|', 'a shelf', 7, undefined], ['field-guide|', 'one that says nothing of itself', 37, 'place'], ['coasys|', 'a big one', 910, 'source']]) {
  await p.go(id);
  await p.settle(500);
  const m = await map();
  ok(`${name} opens as one map of all that is in it, and nothing lies on anything`, m?.at === id && m.n === n && !m.lies && m.guess === guess && (await page.evaluate(() => document.querySelectorAll('.frame.near').length)) === 0, m && [m.at, m.n, m.lies, m.guess]);
  await p.shot(id.slice(0, -1));
}
ok('at the top there are the map, round and as a tree, and the list, before every other view', (await modes()).join() === 'Map,Tree,List,Coasys', await modes());
await p.go('notes|');
await p.settle(500);
const cards = await page.evaluate(() => [...document.querySelectorAll('.map-near .map-card')].map((e) => { const b = e.querySelector('b'); return { text: b.textContent, whole: b.scrollHeight <= b.clientHeight + 1, size: parseFloat(getComputedStyle(b).fontSize) }; }));
ok('with a few things each can be read at once', cards.length >= 3 && cards.every((c) => c.whole && c.size >= 11), cards);
ok('what somebody drew between two of them is a line with its words', (await map()).words.includes('she asked about'), (await map()).words);

// Nothing but the map is in the picture on the way in, and nothing of the map in the list.
await p.go('hall|');
await p.settle(400);
const lies = page.evaluate(() => new Promise((done) => { let most = 0; let n = 0; const f = () => { const { plane } = window.browser; if (plane.moving) { n++; for (const e of document.querySelectorAll('.plane > .frame > :is(.disc, .orb, .cap)')) { const r = e.getBoundingClientRect(); if (r.width < 700) continue; const c = getComputedStyle(e); if (c.visibility !== 'hidden') most = Math.max(most, Number(c.opacity) * Number(getComputedStyle(e.parentElement).opacity)); } } if (n > 3 && !plane.moving) done({ n, most }); else requestAnimationFrame(f); }; f(); }));
await page.evaluate(() => window.browser.plane.enter('hall|t-roof'));
const over = await lies;
ok('on the way in nothing lies over the map', over.n > 10 && over.most < 0.05, over);
await page.locator('.viewswitch [data-way=list]').click();
await p.settle(500);
ok('in the list there is nothing of the map', (await page.evaluate(() => ['.map-side', '.map-doors', '.map-near'].every((q) => document.querySelector(q).hidden) && getComputedStyle(document.querySelector('canvas.map')).opacity === '0')));
await page.locator('.viewswitch [data-way=map]').click();
await p.settle(500);

// ---- a kind is no place ----
await p.go('hall|', 'hall|Task');
await p.settle(500);
const lit = () => page.evaluate(() => { const { world, plane } = window.browser; const out = world.siftedOut(plane.current); const m = world.map(plane.current); return out && m.things.filter((_, i) => !out[i]).map((x) => x.kind); });
ok('who is sent to a kind is on the map of the space, and only those are lit', (await p.at()) === 'hall|' && (await lit())?.length === 6 && (await lit()).every((k) => k === 'task'), [await p.at(), await lit()]);
ok('and the filter says so', (await page.locator('.sift select').first().evaluate((e) => e.selectedOptions[0].textContent)) === 'task');
await page.getByText('Clear', { exact: true }).click();
await page.waitForTimeout(200);
ok('cleared, all of them are', (await lit()) === undefined);

// ---- in, out, back, forward ----
const state = () => page.evaluate(() => { const { plane, world } = window.browser; const e = plane.eye(); return { at: plane.current, mode: world.modeOf(plane.current), k: e ? +e.k.toFixed(2) : 1, x: e ? +e.x.toFixed(2) : 0, chosen: plane.chosen ?? '' }; });
const enter = async (id) => { await page.evaluate((i) => window.browser.plane.enter(i), id); await p.settle(500); };
const back = async (how = 'button') => { if (how === 'button') await page.locator('.bar [data-went=back]').click(); else await page.keyboard.press('Alt+ArrowLeft'); await page.waitForTimeout(60); await p.settle(650); };
const forward = async (how = 'button') => { if (how === 'button') await page.locator('.bar [data-went=forward]').click(); else await page.keyboard.press('Alt+ArrowRight'); await page.waitForTimeout(60); await p.settle(650); };
await enter('hall|t-roof');
const roof = await map();
ok('in a thing the map goes on', roof.at === 'hall|t-roof' && roof.n === 5 && roof.names[0] === 'The roof before winter', roof);
// Straight into a thing, from somewhere else.
await p.go('home');
await p.go('hall|', 'hall|t-roof');
await p.settle(400);
ok('straight into a thing, from Home, there is its map too', (await map())?.n === 5, await map());
await enter('hall|t-sail');
const deep = await state();
await page.keyboard.press('Escape');
await p.settle(500);
const up = await state();
await back();
ok('out is one level up, and back is where one was before that', up.at === 'hall|t-roof' && (await p.at()) === 'hall|t-sail', [up, await state()]);
ok('there it looks as it did', JSON.stringify(await state()) === JSON.stringify(deep), [deep, await state()]);
// Twenty steps: places, lists, from near, with something chosen. All of them back, and all of them forward again.
const was = [];
const note = async () => was.push(await state());
const WAYS = [
  () => p.go('hall|'), () => page.locator('.viewswitch [data-way=list]').click(), () => page.locator('.viewswitch [data-way=map]').click(), () => enter('hall|t-roof'), () => enter('hall|t-tiles'), () => page.keyboard.press('Escape'), () => page.keyboard.press('Escape'),
  () => p.go('notes|'), () => page.locator('.viewswitch [data-way=list]').click(), () => p.go('shelf|'), () => p.go('examples|'), () => p.go('field-guide|'), () => p.go('hall|'), () => enter('hall|t-soup'), () => p.go('home'), () => p.go('hall|', 'hall|t-roof'), () => enter('hall|t-ladder'), () => p.go('notes|', 'notes|n-boat'), () => p.go('coasys|'), () => p.go('shelf|'),
];
await p.go('notes|');
for (const [i, go] of WAYS.entries()) {
  // Before some of them one looks from near, and chooses something.
  if ([3, 12].includes(i)) { await page.keyboard.press('ArrowDown'); await p.settle(500); await page.keyboard.press('ArrowRight'); await p.settle(500); }
  await note();
  await go();
  await page.waitForTimeout(80);
  await p.settle(500);
}
const last = await state();
const wrong = [];
for (let i = was.length - 1; i >= 0; i--) { await back(i % 2 ? 'button' : 'keys'); await poll(async () => JSON.stringify(await state()) === JSON.stringify(was[i]), 2500); const s = await state(); if (JSON.stringify(s) !== JSON.stringify(was[i])) wrong.push([i, was[i], s]); }
ok(`${WAYS.length} steps back, each to the place, the map or list, the camera and what was chosen`, !wrong.length, wrong.slice(0, 4));
const fails = [];
for (let i = 1; i <= was.length; i++) { await forward(i % 2 ? 'button' : 'keys'); const s = await state(); const to = was[i] ?? last; if (s.at !== to.at || s.mode !== to.mode) fails.push([i, to, s]); }
ok('and all of them forward again', !fails.length, fails.slice(0, 4));
ok('at the end there is no forward', await page.locator('.bar [data-went=forward]').evaluate((e) => e.disabled || e.hasAttribute('disabled')));
await page.mouse.move(700, 400);
await page.evaluate(() => { for (const type of ['mousedown', 'mouseup']) window.dispatchEvent(new MouseEvent(type, { button: 3, bubbles: true, cancelable: true })); });
await p.settle(700);
ok('the side button of the mouse goes back too', (await p.at()) === was.at(-1).at, await p.at());

// Pressed quickly it goes as many steps, and what is pressed on the way is not lost.
const quick = went => page.evaluate((n) => { for (let i = 0; i < n; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true })); }, went);
await quick(4);
await poll(async () => (await p.at()) === was.at(-5).at, 6000);
await p.settle(800);
ok('four presses at once are four steps', (await p.at()) === was.at(-5).at, [await p.at(), was.at(-5).at]);

// ---- a double press: into a thing, and never out ----
const spots = () => page.evaluate(() => {
  const { world, plane } = window.browser;
  const m = world.map(plane.current);
  const s = plane.seen(plane.currentPath);
  const S = plane.span * s.k;
  const cards = new Map([...document.querySelectorAll('.map-near [data-id]')].map((e) => [e.dataset.id, e.getBoundingClientRect()]));
  const far = (i, x, y) => { const q = cards.get(m.things[i].id); return q ? Math.hypot(Math.max(q.x - x, 0, x - q.right), Math.max(q.y - y, 0, y - q.bottom)) : Math.hypot(s.x + m.x[i] * S - x, s.y + m.y[i] * S - y) - (m.below[i] ? m.r[i] * S : Math.min(34, m.r[i] * S)); };
  const free = (x, y) => { const e = document.elementFromPoint(x, y); return e?.closest('.stage') && !e.closest('button, .map-side'); };
  let [empty, beside] = [];
  for (let y = 110; y < innerHeight - 90 && !(empty && beside); y += 7) for (let x = 30; x < innerWidth - 30; x += 7) {
    if (!free(x, y)) continue;
    const d = m.things.map((_, i) => far(i, x, y)).map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    if (d[0][0] > 40) empty ??= [x, y];
    if (d[0][0] > 8 && d[0][0] < 13 && (d[1]?.[0] ?? 99) > 24 && d[0][1] !== (m.inside ? m.tops[0] : -1)) beside ??= [x, y, m.things[d[0][1]].id];
  }
  return { empty, beside, middle: m.middle ? [s.x + m.middle.x * S, s.y + m.middle.y * S] : [s.x + m.x[m.tops[0]] * S, s.y + m.y[m.tops[0]] * S] };
});
const twice = async (at, pause = 0) => { await page.mouse.click(at[0], at[1]); if (pause) await page.waitForTimeout(pause); await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 }); await p.settle(700); return p.at(); };
for (const way of [['hall|'], ['hall|', 'hall|t-roof']]) {
  await p.go(...way);
  await p.settle(500);
  const s = await spots();
  const at = [s.empty && (await twice(s.empty)), s.empty && (await twice(s.empty, 200)), await twice(s.middle), await twice(s.middle, 200)];
  ok(`a double press on empty ground, or on what is in the middle, leaves one in ${way.at(-1)}`, at.every((x) => x === way.at(-1)), [s, at]);
}
await p.go('hall|', 'hall|t-roof');
await p.settle(500);
await page.keyboard.press('Escape');
await p.settle(700);
ok('Esc goes out', (await p.at()) === 'hall|', await p.at());
for (const [id, pause] of [['hall|', 0], ['hall|', 220], ['coasys|', 0]]) {
  await p.go(id);
  await p.settle(500);
  const { beside } = await spots();
  ok(`one beside a thing in ${id}, by less than 14 pixels, is for the thing${pause ? ', slowly too' : ''}`, Boolean(beside) && (await twice(beside, pause)) === beside[2], [beside, await p.at()]);
}

// ---- what is said is in the talk of its place, and is no thing of the map ----
await p.go('hall|');
await p.settle(400);
const said = await page.evaluate(() => { const { world } = window.browser; return { kinds: [...new Set(world.map('hall|').things.map((x) => x.kind))], make: world.tray('hall|').make.map((m) => m.label) }; });
ok('no message is a thing on the map, nor something to put there', said.kinds.includes('task') && !said.kinds.includes('message') && said.make.includes('task') && !said.make.includes('message'), said);
const talks = await open({ shut: false });
await talks.go('hall|', 'hall|t-ladder');
await talks.settle(500);
ok('it stands in the talk of what it is about', (await talks.page.locator('.side [data-lines]').innerText()).includes('I can bring a ladder'), await talks.page.locator('.side [data-lines]').innerText());
await talks.page.context().close();

// ---- by what the map goes, where nobody says it ----
const plain = (id, near) => `NEIGHBOURHOOD ${id}
  NAME "Birds"
  ADDRESS "neighbourhood://${id}"
  DNA
    SHAPE ( NAME Sighting, PROPERTY ( NAME title, TYPE string, REQUIRED ), RELATION ( NAME shot, SHAPE ImageBlock ), RELATION ( NAME cover_picture ), RELATION ( NAME place, SHAPE Spot ) )
    SHAPE ( NAME ImageBlock, PROPERTY ( NAME title, TYPE string ) )
    SHAPE ( NAME Spot, PROPERTY ( NAME name, TYPE string, REQUIRED ) )
  GROUP
    OF Sighting
${Array.from({ length: 6 }, (_, i) => `    RECORD s${i} ( title "Bird ${i}", shot <i${i % 2}>, cover_picture <i0>${near && i < 3 ? ', place <o1>' : ''}, AT 2026-01-0${i + 1}T08:00 )`).join('\n')}
  GROUP
    OF ImageBlock
    RECORD i0 ( title "One picture", AT 2026-01-01T07:00 )
    RECORD i1 ( title "Another one", AT 2026-01-01T07:01 )
  GROUP
    OF Spot
    RECORD o1 ( name "The pond", AT 2026-01-01T06:00 )
`;
for (const [id, near, by] of [['birds', true, 'place'], ['birds-2', false, 'kind']]) {
  await page.evaluate(([n, t]) => window.browser.world.hold(n, t), [id, plain(id, near)]);
  await p.go(`${id}|`);
  await p.settle(400);
  const m = await map();
  ok(`a picture is not what the map goes by, though most name one: ${by}`, m?.guess === by, m);
}

// ---- things are made and changed on it ----
// With the mouse a kind is chosen and then the ground pressed; Enter in place of the press writes it by itself.
const make = async (q, kind, text) => { await q.page.locator('.tools [data-kind]', { hasText: kind }).first().click(); await q.page.keyboard.press('Enter'); await q.page.locator('.writer textarea').fill(text); await q.page.keyboard.press('Enter'); };
await p.go('hall|');
await p.settle(500);
const had = (await map()).n;
await make(p, /task/i, 'Sweep the attic');
ok('something new comes onto the map', await p.until((n) => window.browser.world.map('hall|')?.things.length === n, had + 1) && (await map()).names.includes('Sweep the attic'), await map());
await page.keyboard.press('Escape');
await p.go('hall|');
await enter('hall|t-ladder');
await p.settle(500);
ok('a thing with nothing on it is alone on its map, and what there is to know of it is beside it', (await map()).n === 1 && (await page.locator('.inspector').innerText()).includes('Borrow the long ladder'), await map());
await p.shot('alone');
await page.locator('.inspector').getByText('Borrow the long ladder').last().click();
const field = page.locator('.inspector .edit textarea, .inspector .edit input').first();
await field.fill('Borrow the very long ladder');
await page.keyboard.press('Enter');
ok('there it is changed, and the map says it', await p.until(() => window.browser.world.map('hall|t-ladder')?.things[0].name === 'Borrow the very long ladder'), await map());
await page.keyboard.press('Escape');
await p.go('hall|', 'hall|t-ladder');
await p.settle(400);
// While something is chosen what can be made on it is in the panel beside it.
await page.locator('.inspector [data-add]', { hasText: /task/i }).first().click();
await page.locator('.inspector .edit textarea, .inspector .edit input').first().fill('Ask the fire brigade');
await page.keyboard.press('Enter');
ok('made in a thing, it hangs on it', await p.until(() => window.browser.world.map('hall|t-ladder')?.things.length === 2), await map());
// The outline goes there on the same map.
await p.go('hall|');
await page.keyboard.press('o');
await p.settle(500);
await page.locator('.outline input').fill('Hooks');
await p.settle(400);
await page.locator('.outline .o-row:not(.o-head)').first().click();
await p.settle(900);
ok('the outline shows a thing where it stands on the map, near enough to read it', (await p.at()) === 'hall|' && (await state()).k > 1.5 && (await state()).chosen === 'hall|t-hooks', await state());
await page.keyboard.press('o');
ok('no errors', !p.errors.length, p.errors);
await page.context().close();

// ---- a small window, and a finger ----
const small = await open({}, [1280, 720]);
await small.go('hall|');
await small.settle(500);
await small.shot('small-window');
ok('in a small window too it is one map', await small.page.evaluate(() => { const m = window.browser.world.map('hall|'); return m?.things.length === 11 && !m.things.some((t) => t.id === 'hall|c-1'); }));
await small.page.context().close();
const tall = await open({}, [390, 844]);
await tall.go('hall|');
await tall.settle(500);
const off = await tall.page.evaluate(() => { const { world, plane } = window.browser; const m = world.map('hall|'); const s = plane.seen(plane.currentPath); const S = plane.span * s.k; return m.things.filter((_, i) => { const [x, r] = [s.x + m.x[i] * S, m.r[i] * S]; return x - r < 0 || x + r > innerWidth; }).length; });
ok('in a narrow one all of it is in the window', off === 0, off);
await tall.shot('narrow');
await tall.page.context().close();

// ---- on a node ----
if (process.env.AD4M_WORLD && existsSync(`${process.env.AD4M_WORLD}/world.json`)) {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const outside = new Ad4mClient(world.url, world.admin);
  const W = sourceOf(world, world.spaces.workshop.uuid);
  const [a, b] = [await open({ url: world.url, token: world.write, name: 'node-' }), await open({ url: world.url, token: world.write, name: 'other-' })];
  for (const q of [a, b]) { await q.go(`${W}|`); await q.until((l) => (window.browser.world.map(l)?.things.length ?? 0) > 3, `${W}|`, 15000); }
  const there = () => a.page.evaluate((l) => window.browser.world.map(l)?.things.map((x) => x.name), `${W}|`);
  ok('a space of a node opens as its map', (await there())?.length > 3, await there());
  await a.settle(500);
  await a.shot('space');
  await make(a, /topic/i, 'A shed for the bicycles');
  ok('something made there is on the node', await poll(async () => JSON.parse(JSON.stringify(await outside.perspective.modelQuery(uuidOf(W), 'work://Topic', '{}'))).instances.some((r) => r.title === 'A shed for the bicycles'), 10000));
  const comes = (q) => q.until((l) => window.browser.world.map(l)?.things.some((x) => x.name === 'A shed for the bicycles'), `${W}|`, 10000);
  ok('on the map, and on that of the other one', (await comes(a)) && (await comes(b)));
  ok('no errors there', !a.errors.length && !b.errors.length, [a.errors, b.errors]);
  outside.close();
}
await browser.close();
end();
