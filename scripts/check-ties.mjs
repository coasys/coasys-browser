/**
 * Connections as a person uses them: read one, pull a new one from the dot of a card, connect by the button, change its words, take it
 * away, and what is there where a space has no kind for them. And that moving one thing moves nobody else.
 *
 *   PORT=… node scripts/check-ties.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const p = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { shots: process.argv[2], shut: true });
const { page } = p;
const ties = () => page.evaluate(() => { const { world, plane } = window.browser; return world.connections.list(plane.current).map((t) => ({ a: t.a, b: t.b, words: t.words, by: t.by, main: Boolean(t.main), field: t.field })); });
const box = (id) => page.evaluate((i) => { const r = [...document.querySelectorAll('.frame.near')].find((e) => e.dataset.path.endsWith(`/${i}`)).querySelector('.disc').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, bottom: r.bottom }; }, id);
const drawn = async (words) => (await ties()).find((t) => t.by === 'drawn' && t.words === words);
const pull = async (a, b) => {
  const [from, to] = [await box(a), await box(b)];
  await page.mouse.move(from.x, from.y);
  await page.waitForTimeout(80);
  await page.mouse.move(from.x, from.bottom - 1, { steps: 3 });
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
};

await p.go('hall|', 'hall|Task');
ok('a drawn one is there with its words, a declared one without a line of its own is not told twice', (await ties()).filter((t) => t.by === 'drawn').map((t) => `${t.a} ${t.words} ${t.b}`).join() === 'hall|t-ladder is needed first for hall|t-tiles' && (await ties()).filter((t) => t.by === 'said').every((t) => t.main), await ties());
ok('as a line with an arrow, and its words on it', (await page.locator('.ties .drawn .tip').count()) === 1 && (await page.locator('.tie-words .drawn').innerText()) === 'is needed first for');
await p.shot('01-there');
const clear = await page.evaluate(() => { const w = document.querySelector('.tie-words .drawn').getBoundingClientRect(); return ![...document.querySelectorAll('.frame.near .disc')].some((d) => { const r = d.getBoundingClientRect(); return w.x < r.right && w.right > r.x && w.y < r.bottom && w.bottom > r.y; }); });
ok('the words lie on no card', clear);

const places = () => page.evaluate(() => JSON.stringify(window.browser.world.links(window.browser.plane.current).map((l) => [l.child, l.x.toFixed(4), l.y.toFixed(4), l.d.toFixed(4)]).sort()));
const before = await places();
await pull('hall|t-soup', 'hall|t-roof');
await p.shot('02-pulling');
await page.mouse.up();
await p.settle(200);
ok('let go over another card it asks what connects them, what the shapes declare first', (await page.locator('.tie-ask [data-way]').allInnerTexts()).join() === 'Soup for Saturday · part of → The roof before winter,The roof before winter · part of → Soup for Saturday', await page.locator('.tie-ask').innerText().catch(() => ''));
await p.shot('03-asks');
await page.locator('.tie-ask input').fill('keeps us warm for');
await page.keyboard.press('Enter');
await p.settle(500);
ok('in my own words it is a connection now', Boolean(await drawn('keeps us warm for')), await ties());
ok('and nothing went anywhere', (await places()) === before);
ok('a program can read it too', /connection "Soup for Saturday → The roof before winter: keeps us warm for"/.test(await p.tree('hall', 'Thread').then((t) => t)) || /keeps us warm for/.test(await page.evaluate(() => JSON.stringify(window.browser.world.connections.port.open('hall', 'Thread')))));

await page.locator('.tie-words .drawn', { hasText: 'keeps us warm' }).click();
ok('pressed, it says what it is and who drew it', /Drawn by You/i.test(await page.locator('.tie-ask').innerText()) && /Soup for Saturday/.test(await page.locator('.tie-ask').innerText()), await page.locator('.tie-ask').innerText());
ok('and the other words people here use for that, to press', (await page.locator('.tie-ask .usual button').allInnerTexts()).join() === 'is needed first for', await page.locator('.tie-ask .usual').allInnerTexts());
await page.locator('.tie-ask input').fill('waits for');
await p.shot('04-pressed');
await page.keyboard.press('Enter');
await p.settle(400);
ok('its words can be changed', Boolean(await drawn('waits for')) && !(await drawn('keeps us warm for')));

await page.mouse.click(...Object.values(await box('hall|t-hooks')).slice(0, 2));
// The stage gets its new room a moment after the inspector opened.
await p.settle(900);
await page.locator('.inspector [data-connect]').click();
await page.mouse.click(...Object.values(await box('hall|t-tiles')).slice(0, 2));
await p.settle(200);
ok('by the button: press Connect, then the other one', await page.locator('.tie-ask input').isVisible());
await page.keyboard.press('Escape');
ok('Esc leaves it, and not the level', !(await page.locator('.tie-ask').count()) && (await p.at()) === 'hall|Task');

// By what the shape declares: it is part of the other one then.
await pull('hall|t-soup', 'hall|t-tiles');
await page.mouse.up();
await p.settle(200);
await page.locator('.tie-ask [data-way]').first().click();
await p.settle(600);
ok('a declared one is a field of the thing, and has the line of what belongs together', (await ties()).some((t) => t.a === 'hall|t-soup' && t.b === 'hall|t-tiles' && t.field === 'part_of' && t.main), await ties());
// What holds one more is a step bigger; that is what its kind asks for, and its place is the same.
const spots = (s) => JSON.parse(s).map(([id, x, y]) => [id, x, y].join()).join();
ok('and nobody went anywhere for that either', spots(await places()) === spots(before), [await places(), before]);

// Moving a card: its lines come along, the others stay.
const soup = await box('hall|t-soup');
await page.mouse.move(soup.x, soup.y);
await page.mouse.down();
await page.mouse.move(soup.x + 60, soup.y + 120, { steps: 8 });
const line = await page.locator('.ties .drawn .line').evaluateAll((l) => l.map((e) => e.getAttribute('d')).join());
await page.mouse.move(soup.x + 90, soup.y + 200, { steps: 8 });
ok('in the hand its lines go with it', line !== (await page.locator('.ties .drawn .line').evaluateAll((l) => l.map((e) => e.getAttribute('d')).join())));
await page.mouse.up();
await p.settle(600);
const rest = (s) => JSON.parse(s).filter(([id]) => id !== 'hall|t-soup').map(([id, x, y]) => [id, x, y].join()).join();
ok('and nobody else moved', rest(await places()) === rest(before));

await page.locator('.tie-words .drawn', { hasText: 'waits for' }).click();
ok('where one may not delete it is not offered', !(await page.locator('.tie-ask [data-remove]').count()));
await page.keyboard.press('Escape');
await p.go('notes|');
await p.settle(400);
ok('with few things: what each says of the others is there, quiet', (await ties()).some((t) => t.by === 'said' && !t.main && t.words === 'about') && (await page.locator('.ties .said').count()) >= 3, await ties());
await p.shot('05-notes');
await page.locator('.tie-words .drawn').first().click();
await page.locator('.tie-ask [data-remove]').click();
await p.settle(400);
ok('taken away, it is gone', !(await ties()).some((t) => t.by === 'drawn'), await ties());
await page.locator('.tie-words .said').first().focus();
await page.keyboard.press('Enter');
ok('a declared one is read the same way, with the keyboard too', /Said by the thing itself/i.test(await page.locator('.tie-ask').innerText().catch(() => '')));
await page.keyboard.press('Escape');

await p.go('shelf|', 'shelf|Book');
await page.locator('.bar [data-about]').click();
await p.settle(400);
ok('a space without a kind for them offers none, and About says why', !(await page.locator('.plane[data-connects]').count()) && /this space has no kind for them/.test(await page.locator('.about').innerText()), await page.locator('.about').innerText());

// ---- the same in a space of an executor, with We's own shape for a connection (`world-places.mjs`) ----
if (process.env.AD4M_WORLD) {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const one = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { url: world.url, token: world.admin, shots: process.argv[2], name: 'ad4m-', shut: true });
  const two = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { url: world.url, token: world.admin, shut: true });
  const source = sourceOf(world, world.spaces.canvas.uuid);
  for (const q of [one, two]) { await q.go(`${source}|`, `${source}|Task`); await q.until((s) => window.browser.world.links(`${s}|Task`).length > 4, source, 15000); await q.settle(600); }
  const all = (q) => q.page.evaluate(() => { const { world, plane } = window.browser; return world.connections.list(plane.current).filter((t) => t.by === 'drawn').map((t) => t.words); });
  const ids = await one.page.evaluate(() => window.browser.world.links(window.browser.plane.current).map((l) => l.child));
  const id = (w) => ids.find((i) => i.endsWith(w));
  ok('AD4M: things have the dot there too', (await one.page.locator('.plane[data-connects]').count()) === 1);
  const at = (q, i) => q.page.evaluate((x) => { const r = [...document.querySelectorAll('.frame.near')].find((e) => e.dataset.path.endsWith(`/${x}`)).querySelector('.disc').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, i);
  await one.page.mouse.click(...(await at(one, id('t-ladder'))));
  await one.settle(800);
  await one.page.locator('.inspector [data-connect]').click();
  await one.page.mouse.click(...(await at(one, id('t-soup'))));
  await one.page.locator('.tie-ask input').fill('comes before');
  await one.page.keyboard.press('Enter');
  ok('AD4M: a connection drawn is kept by the space', await poll(async () => (await all(one)).includes('comes before'), 8000), await all(one));
  ok('AD4M: and somebody else sees it', await poll(async () => (await all(two)).includes('comes before'), 8000), await all(two));
  const [row] = await (async () => { const c = new Ad4mClient(world.url, world.admin); const { instances } = await c.perspective.modelQuery(world.spaces.canvas.uuid, 'we://Relationship', '{}'); c.close(); return instances; })();
  ok("AD4M: as We writes it: both ends with their kinds, the words, and the line a program reads", row && row.label === 'comes before' && /t-ladder$/.test(row.source) && /t-soup$/.test(row.target) && row.sourceType === 'Task' && row.targetType === 'Task' && row.connection === 'Borrow the long ladder → Soup for Saturday: comes before', row);
  await one.shot('connected');
  await two.page.locator('.tie-words .drawn').click();
  await two.page.locator('.tie-ask input').fill('has to be done before');
  await two.page.keyboard.press('Enter');
  ok('AD4M: the other one changes its words, and the first sees that', await poll(async () => (await all(one)).includes('has to be done before'), 8000), await all(one));
  await one.page.locator('.tie-words .drawn').click();
  await one.page.locator('.tie-ask [data-remove]').click();
  ok('AD4M: taken away, it is gone for both', await poll(async () => !(await all(one)).length && !(await all(two)).length, 8000), [await all(one), await all(two)]);
  ok('AD4M: no errors', !one.errors.length && !two.errors.length, [...one.errors, ...two.errors]);
}
ok('no errors in the page', p.errors.length === 0, p.errors);
await browser.close();
end();
