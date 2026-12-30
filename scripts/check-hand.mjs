/**
 * With the hand: a thing on the map stays where it is put, with all that hangs on it, for everybody and after a reload, round and as a tree
 * each by itself; held over another one it goes below that, when one says so; both people move the same thing; two things are connected, in
 * the words of the kinds or in one's own; with a finger; and how smooth it goes with many. Over `people-world.mjs` and `world-hand.mjs`, but for `words` and `pace`, which need no node.
 *
 *   PORT=… AD4M_WORLD=… [PART=round|tree|connect|words|phone|pace] node scripts/check-hand.mjs [folder for pictures]
 *
 * Each part needs a world of its own when they run at the same time. `pace` counts time: alone.
 */
import { readFileSync } from 'node:fs';
import { atMap, outside, poll } from './hands.mjs';
import { Ad4mClient, counter, launch, openKey, person } from './lib.mjs';
const { ok, end } = counter();
const { PART, AD4M_WORLD } = process.env;
const does = (part) => (PART ? PART === part : true);
const world = AD4M_WORLD ? JSON.parse(readFileSync(`${AD4M_WORLD}/world.json`, 'utf8')) : undefined;
const browser = await launch();
const shots = process.argv[2];
const [GOAL, BREAD, LIGHT, LAMP, SONGS, BENCHES, RAIN, SLIP] = ['The harvest supper is a feast', 'Bread is on every table', 'It is bright after sunset', 'Lamps hang in the trees', 'Everybody knows three songs', 'There are benches for sixty', 'We stay dry when it rains', 'The ladder is in the shed'];
const off = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : Infinity);
/** Those that stand elsewhere than before. */
const moved = (a, b) => Object.keys(b).filter((n) => a[n] && off(a[n], b[n]) > 2e-3).sort();
const errors = [];
const two = async () => { const both = await Promise.all(['mira', 'yuki'].map((n) => atMap(browser, world, n, world.hand, { shots, name: `${PART ?? 'all'}-${n}-` }))); await Promise.all(both.map((p) => p.open(10))); errors.push(...both.map((p) => p.errors)); return both; };
const node = world?.hand && outside(new Ad4mClient(world.mira.url, world.mira.admin), world.hand.uuid);
const asks = (p) => p.page.evaluate(() => { const e = document.querySelector('.below-ask'); return e && !e.hidden ? e.querySelector('p').textContent : ''; });
const same = (p, name, at, ms = 8000) => poll(async () => off((await p.spots())[name], at) < 2e-3, ms);

if (does('round')) {
  const [mira, yuki] = await two();
  const start = await mira.spots();
  const links = await node.links({ predicate: 'soa://rel_requires' });
  // ---- while it is in the hand ----
  await mira.drag(BREAD, [1080, 250], { hold: true, steps: 25 });
  await mira.page.waitForTimeout(150);
  await mira.page.mouse.move(1082, 250);
  const [m1, y0] = [await mira.at(BREAD), await yuki.at('The oven is hot')];
  ok('it goes with the hand', off(m1, [1082, 250]) < 4, m1);
  ok('and the other one sees it go, with what hangs on it', await poll(async () => { await mira.page.mouse.move(1080 + Math.random() * 3, 250); return off(await yuki.at(BREAD), [1081, 250]) < 8; }, 4000) && off(await yuki.at('The oven is hot'), y0) > 0, await yuki.at(BREAD));
  await yuki.shot('1-in-her-hand');
  await mira.page.mouse.up();
  await mira.settle(900);
  const now = await mira.spots();
  ok('let go it stays there', off(await mira.at(BREAD), [1081, 250]) < 6, await mira.at(BREAD));
  ok('what hangs on it came along, and nothing else moved', moved(start, now).join() === [BREAD, 'The dough has risen', 'The oven is hot'].sort().join(), moved(start, now));
  ok('it is there for the other one, where nothing else moved either', (await same(yuki, BREAD, now[BREAD])) && moved(start, await yuki.spots()).length === 3, [now[BREAD], (await yuki.spots())[BREAD], moved(start, await yuki.spots())]);
  const after = await node.links({ predicate: 'soa://rel_requires' });
  ok('moving it did not change what it belongs to', JSON.stringify(after.map((l) => l.data).sort()) === JSON.stringify(links.map((l) => l.data).sort()) && (await mira.up(BREAD)) === GOAL);
  await mira.shot('2-moved');

  // ---- a pin, tidying up, and taking that back ----
  await mira.choose(BREAD);
  ok('chosen, it has a pin', await poll(() => mira.page.locator('.map-strip .pin').isVisible()));
  await mira.choose(BENCHES);
  ok('and one nobody moved has none', !(await mira.page.locator('.map-strip .pin').isVisible()));
  await mira.choose(BREAD);
  await mira.shot('3-pin');
  await mira.page.locator('.map-strip .pin').click();
  ok('Tidy up: it goes back to where the map has it, for both', (await same(mira, BREAD, start[BREAD])) && (await same(yuki, BREAD, start[BREAD])), [(await mira.spots())[BREAD], start[BREAD]]);
  await mira.clear();
  await mira.back();
  ok('and that can be taken back', (await same(mira, BREAD, now[BREAD])) && (await same(yuki, BREAD, now[BREAD])), [(await mira.spots())[BREAD], await mira.says()]);

  // ---- a reload ----
  await mira.page.reload();
  await mira.until((l) => window.browser?.plane.current === l && window.browser.world.map(l)?.things.length >= 10, mira.level, 25000);
  await mira.settle(1200);
  ok('after a reload it is where it was put', off((await mira.spots())[BREAD], now[BREAD]) < 2e-3, [(await mira.spots())[BREAD], now[BREAD]]);

  // ---- something new comes ----
  const had = await mira.spots();
  await yuki.choose(GOAL);
  await yuki.page.keyboard.press('Tab');
  await yuki.page.waitForSelector('.writer textarea', { timeout: 3000 });
  await yuki.page.keyboard.type('Everybody has a plate');
  await yuki.page.keyboard.press('Escape');
  await poll(async () => (await mira.names()).includes('Everybody has a plate'), 8000);
  await mira.settle(900);
  ok('when something new comes, what was put somewhere stays there', off((await mira.spots())[BREAD], had[BREAD]) < 2e-3, [(await mira.spots())[BREAD], had[BREAD]]);
  await mira.shot('4-one-more');

  // ---- both the same thing ----
  await yuki.clear();
  await yuki.settle(400);
  await Promise.all([mira.drag(RAIN, [420, 700]), yuki.drag(RAIN, [1000, 730])]);
  const one = () => Promise.all([mira, yuki].map(async (p) => (await p.spots())[RAIN]));
  await mira.page.waitForTimeout(1500);
  ok('both move the same thing at once: it ends at one spot, the same for both', await poll(async () => { const [a, b] = await one(); return off(a, b) < 2e-3; }, 8000), await one());
  await mira.drag(RAIN, [560, 740]);
  await mira.page.waitForTimeout(700);
  await yuki.settle(500);
  await yuki.drag(RAIN, [1180, 480]);
  await yuki.settle(500);
  const theirs = (await yuki.spots())[RAIN];
  await same(mira, RAIN, theirs);
  await mira.back();
  ok('what the other one moved since is not taken back, and it says so', (await poll(async () => /moved: .*changed by somebody else since/.test(await mira.says()), 5000)) && off((await mira.spots())[RAIN], theirs) < 2e-3, [await mira.says(), (await mira.spots())[RAIN], theirs]);

  // ---- all of it ----
  await mira.clear();
  const before = await mira.spots();
  await openKey(mira.page);
  await mira.page.locator('.map-legend .tidy').click();
  await mira.page.keyboard.press('Escape');
  ok('Tidy up for all: nothing has a pin any more', await poll(async () => (await mira.page.evaluate(() => window.browser.world.byHand(window.browser.plane.current))) === 0 && (await yuki.page.evaluate(() => window.browser.world.byHand(window.browser.plane.current))) === 0, 8000));
  await mira.settle(500);
  await mira.back();
  ok('one step takes all of that back', await poll(async () => moved(before, await mira.spots()).length === 0 && moved(before, await yuki.spots()).length === 0, 8000), [moved(before, await mira.spots()), moved(before, await yuki.spots())]);

  // ---- on the map inside a thing ----
  await Promise.all([mira, yuki].map((p) => p.clear()));
  const whole = await mira.spots();
  const inside = await mira.id(GOAL).then((id) => decodeURIComponent(id.split('|')[1]));
  await Promise.all([mira, yuki].map(async (p) => { await p.page.evaluate((a) => { const { plane } = window.browser; return plane.go([...plane.currentPath, `${plane.current.split('|')[0]}|${a}`]); }, encodeURIComponent(inside).replace(/%3A/g, ':')); await p.settle(900); }));
  const first = await mira.spots();
  await mira.drag(SONGS, [1120, 740]);
  await mira.settle(800);
  const there = (await mira.spots())[SONGS];
  ok('inside a thing it is the same: it stays there, for both', off(there, first[SONGS]) > 0.05 && (await same(yuki, SONGS, there)), [there, first[SONGS], (await yuki.spots())[SONGS]]);
  await mira.shot('5-inside');
  await mira.page.keyboard.press('Escape');
  await mira.settle(1200);
  ok('and the map around it is as it was', (await mira.page.evaluate(() => window.browser.plane.current)) === mira.level && moved(whole, await mira.spots()).length === 0, moved(whole, await mira.spots()));
}

if (does('tree')) {
  const [mira, yuki] = await two();
  const round = await mira.spots();
  // ---- put it below another ----
  await mira.drag(LAMP, SONGS, { hold: true });
  await mira.page.waitForTimeout(150);
  ok('held over another one, that lights up and it is asked for', await mira.page.evaluate(() => { const [l, t] = [document.querySelector('.below-lit'), document.querySelector('.below-tag')]; return !l.hidden && !t.hidden && /^Put it below\?/.test(t.textContent); }));
  await mira.shot('1-over');
  await mira.page.mouse.up();
  ok('let go there it asks', (await asks(mira)) === `Put ${LAMP} below ${SONGS}?`, await asks(mira));
  await mira.shot('2-asks');
  await mira.page.locator('.below-ask button', { hasText: 'No' }).click();
  await mira.settle(600);
  ok('no: it is where it was, and nothing was written', (await mira.up(LAMP)) === LIGHT && moved(round, await mira.spots()).length === 0 && (await mira.undoTitle()) === '', [await mira.up(LAMP), moved(round, await mira.spots())]);
  await mira.drag(LAMP, SONGS);
  await mira.page.locator('.below-ask button', { hasText: 'Put it below' }).click();
  ok('yes: it hangs there, for both', await poll(async () => (await mira.up(LAMP)) === SONGS && (await yuki.up(LAMP)) === SONGS, 8000), [await mira.up(LAMP), await yuki.up(LAMP)]);
  ok('the link moved, in the direction the kind writes it', (await node.needs('soa://songs')).join() === 'soa://lamp' && (await node.needs('soa://light')).join() === '', [await node.needs('soa://songs'), await node.needs('soa://light')]);
  ok('the step has its name', (await mira.undoTitle()) === `Undo: ${LAMP} put below ${SONGS}`, await mira.undoTitle());
  await mira.settle(300);
  await mira.back();
  ok('taken back, the link is where it was', await poll(async () => (await yuki.up(LAMP)) === LIGHT && (await node.needs('soa://songs')).join() === '' && (await node.needs('soa://light')).join() === 'soa://lamp', 8000), [await yuki.up(LAMP), await node.needs('soa://light')]);
  await mira.settle(500);
  await mira.drag(LIGHT, LAMP, { hold: true });
  await mira.page.waitForTimeout(120);
  ok('nothing goes below what hangs on it', await mira.page.evaluate(() => document.querySelector('.below-lit').hidden));
  await mira.page.keyboard.press('Escape');
  await mira.page.mouse.up();
  await mira.settle(600);
  ok('Esc in the middle puts it back', moved(round, await mira.spots()).length === 0 && (await mira.at(LIGHT)) !== undefined, moved(round, await mira.spots()));

  // ---- with the keys alone ----
  await mira.choose(LAMP);
  ok('the panel says what it belongs to', (await mira.page.locator('.inspector section:has(h3:text-is("Belongs to")) button.link').innerText()) === LIGHT);
  await mira.page.locator('.inspector [data-below]').focus();
  await mira.page.keyboard.press('Enter');
  await mira.page.keyboard.type('benches');
  await mira.page.waitForTimeout(150);
  await mira.shot('3-by-its-name');
  await mira.page.keyboard.press('Enter');
  ok('and puts it below another one by its name, without a mouse', await poll(async () => (await yuki.up(LAMP)) === BENCHES, 8000), await yuki.up(LAMP));
  await mira.clear();
  await mira.back();
  await poll(async () => (await yuki.up(LAMP)) === LIGHT, 8000);

  // ---- round and as a tree, each by itself ----
  await mira.drag(BENCHES, [1010, 750]);
  await mira.settle(700);
  const bent = (await mira.spots())[BENCHES];
  ok('one is put somewhere on the round map', off(await mira.at(BENCHES), [1010, 750]) < 20 && off(bent, round[BENCHES]) > 0.1, [await mira.at(BENCHES), bent, round[BENCHES]]);
  await mira.tree();
  await yuki.tree();
  const flat = await mira.spots();
  ok('the tree knows nothing of that', (await mira.page.evaluate(() => window.browser.world.byHand(window.browser.plane.current))) === 0);
  await mira.drag(LIGHT, BENCHES, { hold: true });
  await mira.page.waitForTimeout(200);
  await mira.shot('4-tree-over');
  ok('in the tree a line shows where it would go: under the last that hangs on that one', await mira.page.evaluate(([up, last]) => { const e = document.querySelector('.below-slot'); if (e.hidden) return false; const r = e.getBoundingClientRect(); const [a, b] = [up, last].map((n) => [...document.querySelectorAll('.map-near button')].find((x) => x.textContent.includes(n)).getBoundingClientRect()); return r.y >= b.bottom - 2 && r.y < b.bottom + 20 && r.width > 40 && document.elementsFromPoint(r.x + r.width / 2, r.y).length > 0 && a.bottom < r.y; }, [BENCHES, BENCHES]));
  await mira.page.keyboard.press('Escape');
  await mira.page.mouse.up();
  await mira.settle(600);
  await mira.drag(BENCHES, [1030, 640]);
  await mira.settle(800);
  const put = await mira.spots();
  ok('in the tree it stays where it is put too, and nothing else moves', moved(flat, put).join() === BENCHES && off(await mira.at(BENCHES), [1030, 640]) < 8, [moved(flat, put), await mira.at(BENCHES)]);
  ok('for the other one as well', await same(yuki, BENCHES, put[BENCHES]), (await yuki.spots())[BENCHES]);
  await mira.shot('5-tree-moved');
  await mira.tree(false);
  ok('round it is where it was put round', off((await mira.spots())[BENCHES], bent) < 2e-3, [(await mira.spots())[BENCHES], bent]);
  await mira.tree();
  await mira.page.reload();
  await mira.until((l) => window.browser?.plane.current === l && window.browser.world.map(l)?.things.length >= 10, mira.level, 25000);
  await mira.settle(1200);
  ok('after a reload the tree has it there', off((await mira.spots())[BENCHES], put[BENCHES]) < 2e-3, [(await mira.spots())[BENCHES], put[BENCHES]]);
  await mira.tree(false);

  // ---- what waits at the edge ----
  await mira.drag(SLIP, [1190, 240]);
  await mira.settle(800);
  ok('one that waited at the edge has a place once it is put somewhere, and the heap is gone', (await mira.up(SLIP)) === '' && !(await mira.names()).includes('Not placed yet') && off(await mira.at(SLIP), [1190, 240]) < 60, [await mira.up(SLIP), await mira.at(SLIP), await mira.names()]);
  await mira.shot('6-placed');
}

if (does('connect')) {
  const [mira, yuki] = await two();
  const { page } = mira;
  /** The lines of the map: between which, with which word, and whether somebody drew it. */
  const lines = (p) => p.page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return m.named.map((n) => `${m.things[n.a].name} · ${n.word} · ${m.things[n.b].name}${n.drawn ? ' (drawn)' : ''}`).sort(); });
  const box = (p) => p.page.evaluate(() => { const e = document.querySelector('.line-ask'); return e && !e.hidden ? { say: e.querySelector('.sentence').textContent, ways: [...e.querySelectorAll('[data-way]')].map((b) => b.textContent), own: Boolean(e.querySelector('input[name=words]')) } : undefined; });
  const kinds = async () => (await new Ad4mClient(world.mira.url, world.mira.admin).perspective.all()).find((x) => x.uuid === world.hand.uuid).shapes().then((l) => l.map((x) => x.name ?? x.shape?.name ?? '').join(), () => '');
  const has = (p, line, ms = 10000) => poll(async () => (await lines(p)).includes(line), ms);
  const none = (p, line, ms = 10000) => poll(async () => !(await lines(p)).includes(line), ms);
  ok('Connect stands in the bar', await page.locator('.tools [data-tool=connect]').isVisible());

  // ---- no kind has a word for these two: one's own, and its set comes with the first ----
  await mira.choose(SLIP);
  const dot = await page.evaluate(() => { const e = document.querySelector('.map-dot'); if (e.hidden) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  ok('the chosen one has a dot at its edge', dot && off(dot, await mira.at(SLIP)) < 60, [dot, await mira.at(SLIP)]);
  await mira.shot('1-dot');
  await page.mouse.move(...dot);
  await page.mouse.down();
  await page.mouse.move(...(await mira.at(SONGS)), { steps: 12 });
  ok('pulled over another one, that lights up', await page.evaluate(() => !document.querySelector('.join-lit').hidden));
  await mira.shot('2-pulled');
  await page.mouse.up();
  const first = await box(mira);
  ok('no kind has a word for them: it asks for one', first?.own && !first.ways.length, first);
  await page.keyboard.type('hangs over');
  await mira.shot('3-word');
  await page.keyboard.press('Enter');
  const drawn = `${SLIP} · hangs over · ${SONGS} (drawn)`;
  ok('a line with that word stands between them, for both; the set for it came along', (await has(mira, drawn, 20000)) && (await has(yuki, drawn, 15000)), [await lines(mira), await lines(yuki), await page.evaluate(() => document.querySelector('.line-ask .note')?.textContent), await mira.says()]);
  await poll(async () => !(await box(mira)), 3000);
  ok('a line is no thing: nothing new stands on the map or in the bar', (await mira.names()).length === (await mira.page.evaluate(() => window.browser.world.map(window.browser.plane.current).things.length)) && !(await mira.names()).some((n) => /hangs over/.test(n)) && !(await page.locator('.tools').innerText()).includes('onnection'), [await mira.names(), await kinds()]);
  await mira.clear();
  await mira.settle(400);
  await mira.shot('4-line');
  ok('its word is seen near it', await page.evaluate(() => window.browser.map.curves.lines_.some((l) => l.box)));

  // ---- chosen, changed, taken back, deleted ----
  const press = async (p) => { const at = await p.page.evaluate(() => { const { map } = window.browser; const l = map.curves.lines_.find((x) => x.box); const r = document.querySelector('.stage').getBoundingClientRect(); return [(l.box[0] + l.box[2]) / 2 + r.x, (l.box[1] + l.box[3]) / 2 + r.y]; }); await p.page.mouse.click(...at); await p.page.waitForTimeout(200); };
  await press(mira);
  ok('a press on its word opens it', (await box(mira))?.say === `${SLIP} hangs over ${SONGS}`, await box(mira));
  await mira.shot('5-open');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('feeds');
  await page.keyboard.press('Enter');
  const fed = `${SLIP} · feeds · ${SONGS} (drawn)`;
  ok('other words for it, for both', (await has(mira, fed)) && (await has(yuki, fed)), [await lines(mira), await lines(yuki)]);
  await mira.back();
  ok('and taken back', (await has(yuki, drawn)) && (await none(mira, fed)), [await lines(yuki), await mira.says()]);
  await mira.again();
  await has(yuki, fed);
  await yuki.settle(500);
  await press(yuki);
  await yuki.page.locator('.line-ask [data-remove]').click();
  ok('the other one deletes it, for both', (await none(yuki, fed)) && (await none(mira, fed)), [await lines(mira)]);
  await yuki.back();
  ok('and brings it back', await has(mira, fed), [await lines(mira), await yuki.says()]);

  // ---- C and two presses; the kind has one word for it: made at once ----
  await mira.clear();
  await page.keyboard.press('c');
  await page.mouse.click(...(await mira.still(BENCHES)));
  await page.mouse.click(...(await mira.still(LIGHT)));
  await page.waitForTimeout(400);
  const second = await box(mira);
  await mira.shot('6-asked');
  if (second?.ways.length) {
    ok('it asks what connects them: a word of the kinds, or ones own', second.ways.length >= 1 && second.own, second);
    await page.locator('.line-ask [data-way$=".requires"]').click();
  } else ok('it asks what connects them: a word of the kinds, or ones own', false, second);
  ok('it is a link of the kind, from the first to the second', await poll(async () => (await node.needs('soa://benches')).join() === 'soa://light'), await node.needs('soa://benches'));
  if (await box(mira)) await page.keyboard.press('Escape');
  await mira.settle(500);
  ok('and stays below what it was below: to the other one there is a line', (await poll(async () => (await lines(yuki)).some((l) => l.includes(LIGHT) && (l.includes(BENCHES) || l.includes(GOAL))), 8000)), [await lines(yuki), await yuki.up(LIGHT)]);
  await mira.shot('7-made');
  await mira.back();
  ok('taken back, the link is gone', await poll(async () => (await node.needs('soa://benches')).join() === ''), [await node.needs('soa://benches'), await mira.says()]);

  // ---- the keys alone, and the panel ----
  await mira.choose(SLIP);
  ok('the panel has the line, with a way to change it', await page.locator('.inspector [data-line]').isVisible());
  await page.locator('.inspector [data-line]').focus();
  await page.keyboard.press('Enter');
  ok('which opens it without a mouse', /feeds/.test((await box(mira))?.say ?? ''), await box(mira));
  await page.keyboard.press('Escape');
  ok('Esc closes it, and one is still there', !(await box(mira)) && (await mira.at(SLIP)) !== undefined && (await page.evaluate(() => window.browser.plane.current)) === mira.level);
  await page.keyboard.press('c');
  await page.keyboard.press('Escape');
  ok('Esc after C leaves it, and nothing else', await page.evaluate(() => !document.documentElement.hasAttribute('data-joining')) && (await page.evaluate(() => window.browser.plane.current)) === mira.level);
}

if (does('phone')) {
  const p = await atMap(browser, world, 'mira', world.hand, { shots, name: 'phone-', phone: true, light: true });
  errors.push(p.errors);
  await p.open(10);
  const cdp = await p.page.context().newCDPSession(p.page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  /** A finger that rests so long and then goes. */
  const finger = async (from, to, rest) => { await touch('touchStart', ...from); await p.page.waitForTimeout(rest); for (let k = 1; k <= 10; k++) await touch('touchMove', from[0] + ((to[0] - from[0]) * k) / 10, from[1] + ((to[1] - from[1]) * k) / 10), await p.page.waitForTimeout(16); };
  const start = await p.spots();
  let a = await p.still(RAIN);
  await finger(a, [a[0] + 70, a[1] + 60], 30);
  await touch('touchEnd');
  await p.settle(500);
  ok('a finger that goes at once moves the map, and no thing', moved(start, await p.spots()).length === 0 && off(await p.at(RAIN), a) > 40, [moved(start, await p.spots()), a, await p.at(RAIN)]);
  await p.page.evaluate(() => window.browser.plane.look(undefined));
  await p.settle(700);
  a = await p.still(RAIN);
  const to = [a[0] + 40, a[1] - 90];
  await finger(a, to, 520);
  await p.shot('1-held');
  await touch('touchEnd');
  await p.settle(900);
  ok('one that rested takes the thing, and it stays where it is let go', moved(start, await p.spots()).join() === RAIN && off(await p.at(RAIN), to) < 30, [moved(start, await p.spots()), to, await p.at(RAIN)]);
  await p.shot('2-moved');
  await finger(await p.still(LAMP), await p.still(BENCHES), 520);
  await touch('touchEnd');
  await p.page.waitForTimeout(300);
  ok('held over another one it asks, inside of the window and beside the one it is about', (await asks(p)) === `Put ${LAMP} below ${BENCHES}?` && (await p.page.evaluate(() => { const r = document.querySelector('.below-ask').getBoundingClientRect(); const l = document.querySelector('.below-lit').getBoundingClientRect(); return (r.y >= l.bottom - 2 || r.bottom <= l.y + 2 || r.x >= l.right - 2 || r.right <= l.x + 2) && r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight && [...document.querySelectorAll('.below-ask button')].every((b) => { const q = b.getBoundingClientRect(); return document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2) === b; }); })), await asks(p));
  await p.shot('3-asks');
  await p.page.locator('.below-ask button', { hasText: 'Put it below' }).tap();
  ok('and one press does it', await poll(async () => (await p.up(LAMP)) === BENCHES, 8000), await p.up(LAMP));
  await p.page.locator('.askline [data-do=undo]').tap();
  ok('and Undo in the row takes it back', await poll(async () => (await p.up(LAMP)) === LIGHT, 8000), await p.up(LAMP));
}

if (does('words')) {
  // A place in the page whose kinds have one word for two things: a job and who leads it.
  const p = await person(await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' }), { one: true, shut: true, strip: true, shots, name: 'words-' });
  errors.push(p.errors);
  const { page } = p;
  await page.evaluate(() => window.browser.look.choose('glow-light'));
  await page.evaluate((t) => window.browser.world.hold('barn', t), `NEIGHBOURHOOD barn
  NAME "Barn"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE delete, VALUE place, VALUE dna )
    SHAPE ( NAME Job, LABEL "job", PROPERTY ( NAME title, TYPE string, REQUIRED ), RELATION ( NAME part_of, SHAPE Job ), RELATION ( NAME led_by, SHAPE Helper ) )
    SHAPE ( NAME Helper, LABEL "helper", PROPERTY ( NAME name, TYPE string, REQUIRED ) )
  GROUP ( OF Job, RECORD a ( title "The barn is painted", AT "2026-12-01" ), RECORD b ( title "The doors hang", part_of <a>, AT "2026-12-02" ), RECORD c ( title "The roof is swept", part_of <a>, AT "2026-12-03" ), RECORD e ( title "The floor is dry", part_of <a>, AT "2026-12-03" ) )
  GROUP ( OF Helper, RECORD t ( name "Ines Moor", AT "2026-12-04" ) )
`);
  await p.go('barn|');
  await p.settle(1000);
  const at = (n) => page.evaluate((x) => { const { world, map } = window.browser; const i = world.map('barn|').things.findIndex((t) => t.name === x); const s = map.spots(); const r = document.querySelector('.stage').getBoundingClientRect(); return [s.x[i] + r.x, s.y[i] + r.y]; }, n);
  const lines = () => page.evaluate(() => { const m = window.browser.world.map('barn|'); return m.named.map((n) => `${m.things[n.a].name} · ${n.word} · ${m.things[n.b].name}`); });
  const pair = async (a, b) => { await page.keyboard.press('c'); await page.mouse.click(...(await at(a))); await page.mouse.click(...(await at(b))); await page.waitForTimeout(300); };
  await pair('The roof is swept', 'Ines Moor');
  ok('the kinds have one word for these two: the line is made at once', (await lines()).join() === 'The roof is swept · led by · Ines Moor', await lines());
  ok('and it says so, with room for other words', (await page.locator('.line-ask .sentence').textContent()) === 'The roof is swept led by Ines Moor' && (await page.locator('.line-ask input').isVisible()));
  await p.shot('1-at-once');
  await page.locator('.line-ask input').fill('is good for');
  await page.locator('.line-ask input').press('Enter');
  ok('other words take its place', await poll(async () => (await lines()).join() === 'The roof is swept · is good for · Ines Moor', 6000), await lines());
  await p.settle(500);
  await page.keyboard.press('Control+z');
  ok('which is one step to take back', await poll(async () => (await lines()).join() === 'The roof is swept · led by · Ines Moor', 6000), await lines());
  await page.keyboard.press('Control+Shift+z');
  await poll(async () => /good for/.test((await lines()).join()), 6000);
  await p.settle(400);
  await pair('The doors hang', 'Ines Moor');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  ok('one that was made at once is taken back', await poll(async () => (await lines()).length === 1, 4000), await lines());
  await p.shot('2-lines');
  // Several lines between the same two, and the tree.
  await pair('The roof is swept', 'The doors hang');
  ok('for two that could hang on each other it asks, and moves nothing', (await page.evaluate(() => document.querySelector('.line-ask .what')?.textContent)) === 'Connect' && (await lines()).length === 1, await lines());
  await page.locator('.line-ask input').fill('waits for');
  await page.locator('.line-ask input').press('Enter');
  await poll(async () => (await lines()).length === 2);
  await page.locator('.viewswitch [data-way=tree]').click();
  await p.settle(1300);
  await p.shot('3-tree');
  ok('in the tree the lines have their words too', (await page.evaluate(() => window.browser.map.curves.lines_.filter((l) => l.box).length)) === 2, await page.evaluate(() => window.browser.map.curves.lines_));
  // With a finger.
  const f = await person(await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), { one: true, shut: true, strip: true, shots, name: 'words-phone-' });
  errors.push(f.errors);
  await f.go('hall|');
  await f.settle(1200);
  const seat = (n) => f.page.evaluate((k) => { const { world, map } = window.browser; const m = world.map('hall|'); const i = m.kids.find((l) => l.length > 1)[k]; const s = map.spots(); const r = document.querySelector('.stage').getBoundingClientRect(); return [s.x[i] + r.x, s.y[i] + r.y]; }, n);
  await f.page.touchscreen.tap(...(await seat(0)));
  await f.settle(900);
  const button = f.page.locator('.inspector [data-connect]');
  ok('on a phone Connect is in the sheet of the chosen one', await button.isVisible());
  await button.tap();
  await f.settle(900);
  await f.page.touchscreen.tap(...(await seat(1)));
  await f.page.waitForTimeout(400);
  ok('then the other one is pressed, and it asks inside of the window', await f.page.evaluate(() => { const e = document.querySelector('.line-ask'); const r = e.getBoundingClientRect(); return !e.hidden && r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight; }), await f.page.evaluate(() => [document.querySelector('.line-ask').outerHTML.slice(0, 200), document.querySelector('.saying').textContent]));
  await f.shot('4-asks');
}

if (does('pace')) {
  const p = await person(await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }), { one: true, shut: true, strip: true });
  errors.push(p.errors);
  const { page } = p;
  await page.evaluate((n) => window.browser.world.hold('many', `NEIGHBOURHOOD many
  NAME "Many"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE delete, VALUE place )
    SHAPE ( NAME Aim, PROPERTY ( NAME title, TYPE string, REQUIRED ), PROPERTY ( NAME status, TYPE string, ONE_OF ( VALUE red, VALUE yellow, VALUE green ) ), RELATION ( NAME part_of, SHAPE Aim ) )
  GROUP
    OF Aim
${Array.from({ length: n }, (_, i) => `    RECORD a${i} ( title "State number ${i} is so", status ${['red', 'yellow', 'green'][i % 3]}${i ? `, part_of <a${Math.floor((i - 1) / 5)}>` : ''}, BY did:me, AT "2026-12-01T00:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}" )`).join('\n')}
`), 650);
  await p.go('many|');
  await p.until(() => window.browser.world.map('many|')?.things.length >= 650, null, 20000);
  await p.settle(1500);
  for (const tree of [false, true]) {
    if (tree) { await page.locator('.viewswitch [data-way=tree]').click(); await p.settle(1500); }
    const at = await page.evaluate(() => { const { map } = window.browser; const s = map.spots(); const r = document.querySelector('.stage').getBoundingClientRect(); return [s.x[3] + r.x, s.y[3] + r.y]; });
    await page.mouse.move(...at);
    await page.mouse.down();
    await page.mouse.move(at[0] + 20, at[1] + 10);
    await page.evaluate(() => { window.f = []; window.run = true; let last = 0; const t = (x) => { if (last) window.f.push(x - last); last = x; if (window.run) requestAnimationFrame(t); }; requestAnimationFrame(t); });
    for (let k = 0, t0 = Date.now(); Date.now() - t0 < 2500; k++) await page.mouse.move(at[0] + 260 * Math.sin(k / 25), at[1] + 180 * Math.cos(k / 31));
    const r = await page.evaluate(() => { window.run = false; const s = [...window.f].sort((a, b) => a - b); return { held: document.documentElement.hasAttribute('data-dragging'), pictures: s.length, median: s[s.length >> 1], late: s.filter((v) => v > 25).length, worst: s.at(-1) }; });
    ok(`650 things, ${tree ? 'as a tree' : 'round'}: 60 pictures a second while one is dragged`, r.held && r.median < 17.5 && r.late <= r.pictures * 0.03, r);
    console.log(`     ${JSON.stringify(r)}`);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await p.settle(500);
  }
}
ok('no mistakes on the pages', errors.every((e) => !e.length), errors);
await browser.close();
end();
